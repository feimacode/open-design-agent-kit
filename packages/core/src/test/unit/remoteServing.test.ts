import * as assert from 'node:assert';
import type { NetworkInterfaceInfo } from 'node:os';
import { firstReachableIPv4, remoteServeOptions } from '../../export/remoteServing';

function v4(address: string, internal = false): NetworkInterfaceInfo {
  return {
    address,
    netmask: '255.255.255.0',
    family: 'IPv4',
    mac: '00:00:00:00:00:00',
    internal,
    cidr: `${address}/24`,
  };
}

describe('remote serving', () => {
  it('stays loopback-only when no remote browser is configured', () => {
    assert.deepStrictEqual(remoteServeOptions({}), {});
    assert.deepStrictEqual(remoteServeOptions({ OPEN_DESIGN_BROWSER_URL: '   ' }), {});
  });

  it('binds every interface behind a fresh path token when a remote browser is configured', () => {
    const env = { OPEN_DESIGN_BROWSER_URL: 'http://browser:9222' };
    const first = remoteServeOptions(env);
    const second = remoteServeOptions(env);
    assert.strictEqual(first.bindHost, '0.0.0.0');
    assert.match(first.pathToken ?? '', /^[0-9a-f]{32}$/);
    assert.notStrictEqual(first.pathToken, second.pathToken, 'each run gets its own token');
  });

  it('advertises OPEN_DESIGN_ARTIFACT_HOST when set', () => {
    const options = remoteServeOptions({
      OPEN_DESIGN_BROWSER_URL: 'http://browser:9222',
      OPEN_DESIGN_ARTIFACT_HOST: ' 10.42.1.7 ',
    });
    assert.strictEqual(options.publicHost, '10.42.1.7');
  });

  it('never advertises loopback or a virtual interface', () => {
    const picked = firstReachableIPv4({
      lo: [v4('127.0.0.1', true)],
      tailscale0: [v4('100.64.0.9')],
      docker0: [v4('172.17.0.1')],
      eth0: [v4('10.42.1.7')],
    });
    assert.strictEqual(picked, '10.42.1.7');
  });

  it('falls back to any routable address when the primary NIC is named differently', () => {
    const picked = firstReachableIPv4({ enp1s0: [v4('192.168.1.20')] });
    assert.strictEqual(picked, '192.168.1.20');
  });
});
