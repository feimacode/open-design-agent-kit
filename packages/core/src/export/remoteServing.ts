// Opt-in serving for a remote browser (OPEN_DESIGN_BROWSER_URL). The browser
// runs in another Pod or machine, so it can't reach this process's 127.0.0.1:
// the server has to bind something routable and advertise that address.
//
// Only the short-lived servers that load a page for export, check, compare and
// import opt in. The long-lived preview server stays loopback-only even when a
// remote browser is set, so a container never publishes the workspace for the
// lifetime of the preview.
//
// Binding 0.0.0.0 is not publishing on its own: every request still has to
// carry a fresh random path token (`/<token>/…`), which cannot be guessed and
// is only ever handed to the browser we connected to.
import { randomBytes } from 'node:crypto';
import * as os from 'node:os';
import { BROWSER_URL_ENV } from './browserDiscovery';
import type { StaticServerOptions } from './staticServer';

export const ARTIFACT_HOST_ENV = 'OPEN_DESIGN_ARTIFACT_HOST';

/** Interfaces that are rarely the address another Pod should dial. */
const SKIP_IFACE = /^(lo|tailscale|docker|br-|veth|cni|flannel|kube-|virbr|podman|zt)/;
/** Prefer the primary pod NIC when the host has several. */
const PREFER_IFACE = ['eth0', 'en0', 'ens3', 'enp0s3', 'enp0s8', 'wlan0'];

/** Whether pages are loaded by a browser running somewhere else. */
export function isRemoteServing(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env[BROWSER_URL_ENV]?.trim();
}

/** First routable IPv4 of this host (the Pod IP in Kubernetes), skipping virtual NICs. */
export function firstReachableIPv4(
  ifaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces(),
): string | undefined {
  const candidates: { name: string; address: string }[] = [];
  for (const name of Object.keys(ifaces)) {
    if (SKIP_IFACE.test(name)) continue;
    for (const addr of ifaces[name] ?? []) {
      const isV4 = addr.family === 'IPv4' || (addr.family as unknown) === 4;
      if (isV4 && !addr.internal) candidates.push({ name, address: addr.address });
    }
  }
  for (const preferred of PREFER_IFACE) {
    const hit = candidates.find((c) => c.name === preferred);
    if (hit) return hit.address;
  }
  return candidates[0]?.address;
}

/**
 * Server options for a page the *remote* browser loads: bind every interface
 * and gate requests behind a fresh random path token. `{}` when no remote
 * browser is configured, so callers stay loopback-only by default.
 */
export function remoteServeOptions(
  env: NodeJS.ProcessEnv = process.env,
  token: string = randomBytes(16).toString('hex'),
): Pick<StaticServerOptions, 'bindHost' | 'publicHost' | 'pathToken'> {
  if (!isRemoteServing(env)) return {};
  return {
    bindHost: '0.0.0.0',
    publicHost: env[ARTIFACT_HOST_ENV]?.trim() || firstReachableIPv4() || '127.0.0.1',
    pathToken: token,
  };
}
