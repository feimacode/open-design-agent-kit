// The Feima Design mark, sent in the local server's serverInfo.icons. ChatGPT and
// Codex desktop draw it beside the server's sidebar page (under More); without it
// they show a generic icon. The hosted gateway sends the same mark by URL
// (packages/mcp-gateway/src/icons.ts ICON_SVG; a gateway test keeps them equal).
export const SERVER_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" fill="none"><rect width="128" height="128" rx="28" fill="#202020"/><path d="M64 26L72.5 55.5L102 64L72.5 72.5L64 102L55.5 72.5L26 64L55.5 55.5Z" fill="#87ea5c"/></svg>';

/** serverInfo for the local server: title and the mark as a data URI (no network needed). */
export const LOCAL_SERVER_INFO = {
  title: 'Feima Design',
  websiteUrl: 'https://github.com/feimacode/open-design-agent-kit',
  icons: [{ src: `data:image/svg+xml;base64,${Buffer.from(SERVER_ICON_SVG).toString('base64')}`, mimeType: 'image/svg+xml', sizes: ['any'] }],
};
