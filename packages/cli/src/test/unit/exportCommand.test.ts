import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { buildRenderVideoArgs, ExportArgsError, parseExportFlags, resolveWorkspaceRoot } from '../../exportCommand';

describe('export command', () => {
  it('maps string flags onto export options', () => {
    assert.deepStrictEqual(
      parseExportFlags({ width: '1080', height: '1350', scale: '2', format: 'jpg', quality: '80', maxBytes: '5000000', selector: '[data-od-card]', browser: '/b' }),
      { width: 1080, height: 1350, scale: 2, format: 'jpeg', quality: 80, maxBytes: 5000000, selector: '[data-od-card]', browserPath: '/b', deck: undefined, slides: undefined, editable: undefined, badge: undefined, preset: undefined, bleed: undefined, cropMarks: undefined, dpi: undefined, checkOnly: undefined, data: undefined, sheet: undefined, nameField: undefined, split: undefined, presets: undefined, shapeSheet: undefined, target: undefined, baseUrl: undefined, embedAssets: undefined, maxResolution: undefined, campaignSheet: undefined, transparent: undefined, fps: undefined, duration: undefined, loop: undefined, ffmpegPath: undefined, audio: undefined, audioVolume: undefined, captions: undefined, burnCaptions: undefined, part: undefined, svgProfile: undefined, maxFilmSeconds: undefined, scene: undefined, range: undefined, captionStyle: undefined, captionPosition: undefined, captionSize: undefined, captionsByLanguage: undefined },
    );
    assert.deepStrictEqual(parseExportFlags({}), {
      width: undefined,
      height: undefined,
      scale: undefined,
      format: undefined,
      quality: undefined,
      maxBytes: undefined,
      selector: undefined,
      browserPath: undefined,
      deck: undefined,
      slides: undefined,
      editable: undefined,
      badge: undefined,
      preset: undefined,
      bleed: undefined,
      cropMarks: undefined,
      dpi: undefined,
      checkOnly: undefined,
      data: undefined,
      sheet: undefined,
      nameField: undefined,
      split: undefined,
      presets: undefined,
      shapeSheet: undefined,
      target: undefined,
      baseUrl: undefined,
      embedAssets: undefined,
      maxResolution: undefined,
      campaignSheet: undefined,
      transparent: undefined,
      fps: undefined,
      duration: undefined,
      loop: undefined,
      ffmpegPath: undefined,
      audio: undefined,
      audioVolume: undefined,
      captions: undefined,
      burnCaptions: undefined,
      part: undefined,
      svgProfile: undefined,
      maxFilmSeconds: undefined,
      scene: undefined,
      range: undefined,
      captionStyle: undefined,
      captionPosition: undefined,
      captionSize: undefined,
      captionsByLanguage: undefined,
    });
  });

  it('passes --transparent through', () => {
    assert.strictEqual(parseExportFlags({ format: 'png', transparent: true }).transparent, true);
  });

  it('parses packaging formats and the badge flag', () => {
    assert.deepStrictEqual([parseExportFlags({ format: 'standalone' }).format, parseExportFlags({ format: 'SITE' }).format], ['standalone', 'site']);
    assert.strictEqual(parseExportFlags({ format: 'site', badge: false }).badge, false);
  });

  it('parses deck flags', () => {
    const parsed = parseExportFlags({ format: 'pptx', deck: true, slides: '1, 3' });
    assert.deepStrictEqual([parsed.format, parsed.deck, parsed.slides], ['pptx', true, [1, 3]]);
    assert.strictEqual(parseExportFlags({ format: 'PDF' }).format, 'pdf');
    assert.throws(() => parseExportFlags({ slides: '1,x' }), /--slides must be/);
    assert.strictEqual(parseExportFlags({ format: 'pptx', editable: true }).editable, true);
  });

  it('parses poster flags', () => {
    const parsed = parseExportFlags({ preset: 'a3', bleed: '3.175', cropMarks: true, check: true, data: 'people.csv', sheet: 'S1', nameField: 'name', split: true });
    assert.deepStrictEqual(
      [parsed.preset, parsed.bleed, parsed.cropMarks, parsed.checkOnly, parsed.data, parsed.sheet, parsed.nameField, parsed.split],
      ['a3', 3.175, true, true, 'people.csv', 'S1', 'name', true],
    );
    assert.throws(() => parseExportFlags({ bleed: 'lots' }), /--bleed must be a number/);
    const shapes = parseExportFlags({ presets: 'a3, ig-portrait,story', shapeSheet: true });
    assert.deepStrictEqual([shapes.presets, shapes.shapeSheet], [['a3', 'ig-portrait', 'story'], true]);
  });

  it('parses email and paste flags', () => {
    const embedded = parseExportFlags({ format: 'standalone', embedAssets: true, maxResolution: '2K' });
    assert.strictEqual(embedded.embedAssets, true);
    assert.strictEqual(embedded.maxResolution, '2k');
    assert.throws(() => parseExportFlags({ maxResolution: '8k' }), ExportArgsError);
    const email = parseExportFlags({ format: 'email', baseUrl: 'https://cdn.example.com/launch/' });
    assert.strictEqual(email.format, 'email');
    assert.strictEqual(email.baseUrl, 'https://cdn.example.com/launch/');
    const paste = parseExportFlags({ format: 'paste', target: 'wechat' });
    assert.strictEqual(paste.format, 'paste');
    assert.strictEqual(paste.target, 'wechat');
    assert.throws(() => parseExportFlags({ format: 'paste', target: 'slack' }), /--target must be wechat, notion, newsletter, generic/);
  });

  it('parses motion flags', () => {
    const o = parseExportFlags({ format: 'gif', fps: '12', duration: '2.5', loop: false, ffmpeg: '/opt/ffmpeg' });
    assert.deepStrictEqual([o.format, o.fps, o.duration, o.loop, o.ffmpegPath], ['gif', 12, 2.5, false, '/opt/ffmpeg']);
    assert.throws(() => parseExportFlags({ fps: '7.5' }), /--fps must be an integer/);
  });

  it('rejects malformed flags', () => {
    assert.throws(() => parseExportFlags({ width: '10.5' }), ExportArgsError);
    assert.throws(() => parseExportFlags({ format: 'avi' }), /--format must be png, jpeg, pdf, pptx, standalone, site, email, paste, mp4, webm, gif, mov, video-package, hyperframes or svg/);
    assert.throws(() => parseExportFlags({ scale: 'big' }), /--scale must be a number/);
  });

  it('resolves the workspace as the nearest ancestor containing .open-design/, else cwd, unless given explicitly', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-ws-'));
    await fs.mkdir(path.join(root, '.open-design', 'post'), { recursive: true });
    const artifactDir = path.join(root, '.open-design', 'post');
    assert.strictEqual(await resolveWorkspaceRoot('post.html', undefined, artifactDir), root);
    assert.strictEqual(await resolveWorkspaceRoot('.open-design/post/post.html', undefined, root), root);
    assert.strictEqual(await resolveWorkspaceRoot('post.html', '../..', artifactDir), root);
    const elsewhere = await fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-none-'));
    assert.strictEqual(await resolveWorkspaceRoot('x.html', undefined, elsewhere), elsewhere);
  });

  it('resolves a design Claude Desktop saved in a visible Open Design/ folder', async () => {
    const managed = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-managed-')), 'Open Design');
    await fs.mkdir(path.join(managed, 'coffee-poster'), { recursive: true });
    assert.strictEqual(await resolveWorkspaceRoot('coffee-poster.html', undefined, path.join(managed, 'coffee-poster')), managed);
    const project = await fs.mkdtemp(path.join(os.tmpdir(), 'od-cli-connected-'));
    await fs.mkdir(path.join(project, 'Open Design', 'flyer'), { recursive: true });
    await fs.mkdir(path.join(project, '.open-design'));
    assert.strictEqual(await resolveWorkspaceRoot('Open Design/flyer/flyer.html', undefined, project), project);
  });

  it('builds the HyperFrames render invocation', () => {
    assert.deepStrictEqual(buildRenderVideoArgs('.open-design/promo', '.open-design/promo/exports/promo.mp4', undefined), [
      '--yes',
      'hyperframes',
      'render',
      '.open-design/promo',
      '--quality',
      'high',
      '--output',
      '.open-design/promo/exports/promo.mp4',
    ]);
  });
});
