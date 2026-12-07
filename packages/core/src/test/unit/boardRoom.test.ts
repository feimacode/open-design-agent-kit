import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createBoard, handleBoardRequest, readBoard, readRoomFile, shareBoard, stopSharingBoard, type Board, type RoomTransport } from '../..';

/** A room that lives in memory, for the owner's side. */
function fakeRoom(): RoomTransport & { board?: Board; requests: string[] } {
  const room: RoomTransport & { board?: Board; requests: string[] } = {
    requests: [],
    async create(input) {
      room.board = input.board;
      return { id: 'odr_1', agentToken: 'bra_1', editUrl: 'https://u.example/b/bre_1/', viewUrl: 'https://u.example/b/brv_1/', viewOnly: false };
    },
    async read() {
      return { id: 'odr_1', editUrl: 'https://u.example/b/bre_1/', viewUrl: 'https://u.example/b/brv_1/', viewOnly: false, board: room.board!, comments: [{ id: 'c1', selector: 'body', htmlHint: '', note: 'From the room', status: 'open', createdAt: '2026-12-07T00:00:00Z', updatedAt: '2026-12-07T00:00:00Z', author: 'Ana' }] as never, participants: [] };
    },
    async ops() {
      return { ok: false, errors: ['not used'], stale: [] };
    },
    async request(_id, _t, input) {
      room.requests.push(input.request.kind);
      return { ok: true, version: room.board!.version, changed: false };
    },
    async settings() {
      return { id: 'odr_1', editUrl: 'e', viewUrl: 'v', viewOnly: true, participants: [] };
    },
    async close() {
      return { ...(await room.read('odr_1', 'bra_1')), board: { ...room.board!, title: 'Edited in the room' } };
    },
  };
  return room;
}

describe('shared boards: the owner side', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'board-room-'));
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('shares, forwards the canvas to the room (not the owner’s view or Ask), and pulls back on stop', async () => {
    const made = await createBoard({ workspaceRoot: dir, outputDir: 'designs', title: 'Retro' });
    assert.ok(made.ok);
    if (!made.ok) return;
    const ref = { workspaceRoot: dir, entryPath: made.entryPath };
    const room = fakeRoom();
    const shared = await shareBoard({ ...ref, transport: room, server: 'https://gw.example' });
    assert.ok(shared.ok && shared.created);
    assert.strictEqual(room.board?.room, undefined, 'the owner’s room record stays home');
    const file = await readRoomFile(ref);
    assert.strictEqual(file?.agentToken, 'bra_1');
    const mode = (await fs.stat(path.join(dir, path.dirname(made.entryPath), '.room.json'))).mode & 0o777;
    assert.strictEqual(mode, 0o600);
    await handleBoardRequest({ workspaceRoot: dir, outputDir: 'designs', entryPath: made.entryPath, request: { kind: 'load' }, rooms: room });
    await handleBoardRequest({ workspaceRoot: dir, outputDir: 'designs', entryPath: made.entryPath, request: { kind: 'view', view: {} }, rooms: room });
    assert.deepStrictEqual(room.requests, ['load']);
    const stopped = await stopSharingBoard({ ...ref, transport: room });
    assert.ok(stopped.ok);
    const read = await readBoard(ref);
    assert.ok(!('error' in read) && read.board.title === 'Edited in the room' && !read.board.room);
    assert.strictEqual(await readRoomFile(ref), undefined);
  });
});
