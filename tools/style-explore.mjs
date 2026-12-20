// Style explorations — EXPLORATION BRANCH ONLY, not for main.
// Generates src/styles/explore.css: five alternative palettes/type pairings that sit on top of
// the existing tokens. Nothing in the layout changes; each option only re-points tokens, the
// three font variables (--f-disp headings, --f-ui labels/nav/buttons, --f-body running text)
// and a handful of surfaces that were hardcoded. Run: node tools/style-explore.mjs
import fs from 'node:fs';

const FONTS = `
@font-face{font-family:"Fraunces";font-style:normal;font-weight:100 900;font-display:swap;src:url("/assets/fonts/explore/fraunces-latin-opsz-normal.woff2") format("woff2")}
@font-face{font-family:"Newsreader";font-style:normal;font-weight:200 800;font-display:swap;src:url("/assets/fonts/explore/newsreader-latin-opsz-normal.woff2") format("woff2")}
@font-face{font-family:"Source Serif 4";font-style:normal;font-weight:200 900;font-display:swap;src:url("/assets/fonts/explore/source-serif-4-latin-opsz-normal.woff2") format("woff2")}
@font-face{font-family:"Space Grotesk";font-style:normal;font-weight:300 700;font-display:swap;src:url("/assets/fonts/explore/space-grotesk-latin-wght-normal.woff2") format("woff2")}
`;

// Token slots keep their old names: blue-* = primary accent, green-* = secondary, amber = highlight.
const STYLES = {
  'reading-room': {
    fonts: { disp: '"Fraunces",Georgia,serif', ui: '"Archivo",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' },
    dispWeight: 650,
    glow: ['45,106,79,.13', '176,138,46,.09'],
    light: {
      paper: '#f3efe4', paper2: '#e8e1cf', card: '#fffdf7', 'shelf-band': '#e8e1cf',
      ink: '#1d2a24', ink2: '#34443b', muted: '#66705f', faint: '#a4a993', line: '#e2dccb',
      'blue-d': '#1f4a3a', blue: '#2d6a4f', 'blue-br': '#5a9a7a', 'blue-lt': '#b5d3c2', 'blue-tint': '#e6efe8',
      'green-d': '#8a6a1f', green: '#b08a2e', 'green-br': '#c9a24a', 'green-lt': '#e4cf96',
      amber: '#b5762a', 'amber-lt': '#e0a850',
      btn: '#1f4a3a', 'btn-hover': '#14342a', 'tip-bg': '#1d2a24', 'line-g': 'rgba(45,106,79,.16)',
      shadow: '0 1px 2px rgba(29,42,36,.05),0 10px 30px rgba(29,42,36,.07)', 'shadow-g': '0 8px 28px rgba(45,106,79,.18)',
    },
    dark: {
      paper: '#111612', paper2: '#1c241f', card: '#18201b', 'shelf-band': '#0c100d',
      ink: '#ece6d6', ink2: '#cfc8b6', muted: '#9aa293', faint: '#6b7368', line: '#2b352f',
      'blue-d': '#a8d5bd', blue: '#7fbf9c', 'blue-br': '#5ea582', 'blue-lt': '#2f5a45', 'blue-tint': '#1a2a22',
      'green-d': '#d8b866', green: '#c9a24a', 'green-br': '#b08a2e', 'green-lt': '#5a4a22',
      amber: '#d9a441', 'amber-lt': '#ecc26a',
      btn: '#2d6a4f', 'btn-hover': '#3a7f60', 'tip-bg': '#26302a', 'line-g': 'rgba(127,191,156,.18)',
    },
  },
  'editorial': {
    fonts: { disp: '"Newsreader",Georgia,serif', ui: '"Archivo",system-ui,sans-serif', body: '"Newsreader",Georgia,serif' },
    dispWeight: 600, bodySize: '17.5px', family: 'editorial',
    glow: ['0,0,0,0', '0,0,0,0'],
    light: {
      paper: '#fbfaf7', paper2: '#f0eee8', card: '#ffffff', 'shelf-band': '#f0eee8',
      ink: '#111111', ink2: '#2e2e2e', muted: '#666460', faint: '#a8a6a0', line: '#e2dfd8',
      'blue-d': '#a8231b', blue: '#c8362a', 'blue-br': '#e2685c', 'blue-lt': '#f2c2bc', 'blue-tint': '#fbeeec',
      'green-d': '#111111', green: '#3a3a3a', 'green-br': '#777777', 'green-lt': '#d6d3cc',
      amber: '#c8362a', 'amber-lt': '#e2685c',
      btn: '#111111', 'btn-hover': '#a8231b', 'tip-bg': '#111111', 'line-g': 'rgba(0,0,0,.12)',
      shadow: '0 0 0 1px rgba(0,0,0,.02)', 'shadow-g': '0 6px 18px rgba(0,0,0,.12)',
    },
    dark: {
      paper: '#111110', paper2: '#1c1b19', card: '#171715', 'shelf-band': '#0b0b0a',
      ink: '#f2efe8', ink2: '#d0ccc2', muted: '#9a968c', faint: '#6c6962', line: '#2d2b27',
      'blue-d': '#ff9284', blue: '#f2705f', 'blue-br': '#d9493a', 'blue-lt': '#5a2620', 'blue-tint': '#2a1714',
      'green-d': '#e8e4da', green: '#bdb8ad', 'green-br': '#8c877d', 'green-lt': '#3a3833',
      amber: '#f2705f', 'amber-lt': '#ff9284',
      btn: '#c8362a', 'btn-hover': '#dc4637', 'tip-bg': '#26251f', 'line-g': 'rgba(255,255,255,.1)',
      shadow: '0 0 0 1px rgba(255,255,255,.02)',
    },
  },
  'editorial-blue': {
    // Editorial's structure, Riso's cobalt; pure white and a sans body for long summaries.
    fonts: { disp: '"Newsreader",Georgia,serif', ui: '"Archivo",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' },
    dispWeight: 600, family: 'editorial',
    glow: ['0,0,0,0', '0,0,0,0'],
    light: {
      paper: '#ffffff', paper2: '#f3f4f6', card: '#ffffff', 'shelf-band': '#f3f4f6',
      ink: '#0d0f14', ink2: '#2a2e37', muted: '#61666f', faint: '#a3a8b0', line: '#e3e5e9',
      'blue-d': '#1d3fbf', blue: '#2f55e4', 'blue-br': '#6b86f0', 'blue-lt': '#c3cdfa', 'blue-tint': '#f0f3ff',
      'green-d': '#0d0f14', green: '#2f55e4', 'green-br': '#6b86f0', 'green-lt': '#d6dcf7',
      amber: '#2f55e4', 'amber-lt': '#6b86f0',
      btn: '#0d0f14', 'btn-hover': '#1d3fbf', 'tip-bg': '#0d0f14', 'line-g': 'rgba(0,0,0,.1)',
      shadow: '0 0 0 1px rgba(0,0,0,.02)', 'shadow-g': '0 6px 18px rgba(13,15,20,.12)',
    },
    dark: {
      paper: '#0c0d10', paper2: '#17191e', card: '#121418', 'shelf-band': '#08090b',
      ink: '#f1f2f5', ink2: '#cdd0d6', muted: '#959aa3', faint: '#656a73', line: '#262931',
      'blue-d': '#b3c0ff', blue: '#8296ff', 'blue-br': '#5f78f5', 'blue-lt': '#2c376e', 'blue-tint': '#161b33',
      'green-d': '#f1f2f5', green: '#8296ff', 'green-br': '#5f78f5', 'green-lt': '#2c376e',
      amber: '#8296ff', 'amber-lt': '#b3c0ff',
      btn: '#2f55e4', 'btn-hover': '#4669f0', 'tip-bg': '#22252d', 'line-g': 'rgba(255,255,255,.1)',
      shadow: '0 0 0 1px rgba(255,255,255,.02)',
    },
  },
  'broadsheet': {
    // Newspaper: heavy black serif, black rules, no colour except a highlighter yellow.
    fonts: { disp: '"Source Serif 4",Georgia,serif', ui: '"Archivo",system-ui,sans-serif', body: '"Source Serif 4",Georgia,serif' },
    dispWeight: 800, bodySize: '17px', family: 'editorial',
    glow: ['0,0,0,0', '0,0,0,0'],
    light: {
      paper: '#f8f7f3', paper2: '#eeece6', card: '#ffffff', 'shelf-band': '#eeece6',
      ink: '#0a0a0a', ink2: '#262626', muted: '#5e5e5e', faint: '#a0a0a0', line: '#d9d6ce',
      'blue-d': '#0a0a0a', blue: '#0a0a0a', 'blue-br': '#444444', 'blue-lt': '#cfcfcf', 'blue-tint': '#fff6c7',
      'green-d': '#0a0a0a', green: '#f2c200', 'green-br': '#ffd633', 'green-lt': '#e2dfd7',
      amber: '#d9a800', 'amber-lt': '#f2c200',
      btn: '#0a0a0a', 'btn-hover': '#333333', 'tip-bg': '#0a0a0a', 'line-g': 'rgba(0,0,0,.14)',
      shadow: 'none', 'shadow-g': '0 0 0 2px #0a0a0a',
    },
    dark: {
      paper: '#0d0d0c', paper2: '#191917', card: '#141413', 'shelf-band': '#080808',
      ink: '#f3f1ea', ink2: '#d2cfc6', muted: '#999690', faint: '#66645f', line: '#2e2d2a',
      'blue-d': '#f3f1ea', blue: '#f3f1ea', 'blue-br': '#bdbab2', 'blue-lt': '#3a3935', 'blue-tint': '#2b2610',
      'green-d': '#f3f1ea', green: '#f2c200', 'green-br': '#ffd633', 'green-lt': '#3a3935',
      amber: '#f2c200', 'amber-lt': '#ffd633',
      btn: '#f2c200', 'btn-hover': '#ffd633', 'tip-bg': '#24231f', 'line-g': 'rgba(255,255,255,.12)',
      shadow: 'none', 'shadow-g': '0 0 0 2px #f3f1ea',
    },
    darkInk: '#0a0a0a',
  },
  'swiss': {
    // Swiss/International: grotesk heads (Riso's type) on pure white, red accent, flat and gridded.
    fonts: { disp: '"Space Grotesk",system-ui,sans-serif', ui: '"Space Grotesk",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' },
    dispWeight: 700, family: 'editorial',
    glow: ['0,0,0,0', '0,0,0,0'],
    light: {
      paper: '#ffffff', paper2: '#f2f2f2', card: '#ffffff', 'shelf-band': '#f2f2f2',
      ink: '#000000', ink2: '#1f1f1f', muted: '#5c5c5c', faint: '#a0a0a0', line: '#e0e0e0',
      'blue-d': '#c4160f', blue: '#e2231a', 'blue-br': '#f0574f', 'blue-lt': '#f8c1bd', 'blue-tint': '#fff1f0',
      'green-d': '#000000', green: '#e2231a', 'green-br': '#f0574f', 'green-lt': '#dcdcdc',
      amber: '#e2231a', 'amber-lt': '#f0574f',
      btn: '#e2231a', 'btn-hover': '#000000', 'tip-bg': '#000000', 'line-g': 'rgba(0,0,0,.1)',
      shadow: 'none', 'shadow-g': 'none',
    },
    dark: {
      paper: '#000000', paper2: '#141414', card: '#0b0b0b', 'shelf-band': '#000000',
      ink: '#ffffff', ink2: '#d6d6d6', muted: '#9a9a9a', faint: '#666666', line: '#262626',
      'blue-d': '#ff7a72', blue: '#ff4d44', 'blue-br': '#e2231a', 'blue-lt': '#5c1714', 'blue-tint': '#240a09',
      'green-d': '#ffffff', green: '#ff4d44', 'green-br': '#e2231a', 'green-lt': '#333333',
      amber: '#ff4d44', 'amber-lt': '#ff7a72',
      btn: '#e2231a', 'btn-hover': '#ff4d44', 'tip-bg': '#1c1c1c', 'line-g': 'rgba(255,255,255,.1)',
      shadow: 'none',
    },
  },
  'midnight': {
    // Dark-first: picked with no stored light/dark choice, the page opens dark (see explore.js).
    fonts: { disp: '"Fraunces",Georgia,serif', ui: '"Archivo",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' },
    dispWeight: 560,
    glow: ['232,169,58,.10', '79,168,162,.07'],
    darkGlow: ['232,169,58,.10', '79,168,162,.08'],
    light: {
      paper: '#f2efe8', paper2: '#e5e1d6', card: '#fbfaf6', 'shelf-band': '#e5e1d6',
      ink: '#141a2a', ink2: '#2c3446', muted: '#5f6779', faint: '#9aa1b0', line: '#dedad0',
      'blue-d': '#8a5710', blue: '#a96c16', 'blue-br': '#d39a3c', 'blue-lt': '#ecd2a2', 'blue-tint': '#f6ecd9',
      'green-d': '#2c6f6a', green: '#3d8a85', 'green-br': '#4fa8a2', 'green-lt': '#b5dbd8',
      amber: '#a96c16', 'amber-lt': '#d39a3c',
      btn: '#141a2a', 'btn-hover': '#8a5710', 'tip-bg': '#141a2a', 'line-g': 'rgba(169,108,22,.16)',
      shadow: '0 1px 2px rgba(20,26,42,.06),0 10px 30px rgba(20,26,42,.08)', 'shadow-g': '0 8px 28px rgba(169,108,22,.18)',
    },
    dark: {
      paper: '#0e1320', paper2: '#192034', card: '#151c2d', 'shelf-band': '#0a0e18',
      ink: '#ece6d8', ink2: '#c9c2b3', muted: '#8f97ab', faint: '#5f6779', line: '#252e44',
      'blue-d': '#f4c873', blue: '#e8a93a', 'blue-br': '#c98a1f', 'blue-lt': '#5b4520', 'blue-tint': '#2a2519',
      'green-d': '#8fd0ca', green: '#4fa8a2', 'green-br': '#3d8a85', 'green-lt': '#2c5a57',
      amber: '#e8a93a', 'amber-lt': '#f4c873',
      btn: '#e8a93a', 'btn-hover': '#f4c873', 'tip-bg': '#232c42', 'line-g': 'rgba(232,169,58,.18)',
      shadow: '0 1px 2px rgba(0,0,0,.4),0 12px 34px rgba(0,0,0,.4)',
    },
    darkInk: '#1a1406', // amber fills are light, so text on them goes dark
  },
  'riso': {
    fonts: { disp: '"Space Grotesk",system-ui,sans-serif', ui: '"Space Grotesk",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' },
    dispWeight: 700,
    glow: ['47,85,228,.12', '255,107,53,.10'],
    light: {
      paper: '#fbf7ef', paper2: '#f2ebdc', card: '#ffffff', 'shelf-band': '#f2ebdc',
      ink: '#16163a', ink2: '#34345a', muted: '#66668a', faint: '#a9a9bb', line: '#e6dfcf',
      'blue-d': '#1d3fbf', blue: '#2f55e4', 'blue-br': '#6b86f0', 'blue-lt': '#c3cdfa', 'blue-tint': '#ebeefe',
      'green-d': '#d9480f', green: '#ff6b35', 'green-br': '#ff9466', 'green-lt': '#ffcdb5',
      amber: '#ffb000', 'amber-lt': '#ffcc4d',
      btn: '#2f55e4', 'btn-hover': '#16163a', 'tip-bg': '#16163a', 'line-g': 'rgba(47,85,228,.18)',
      shadow: '4px 4px 0 rgba(22,22,58,.9)', 'shadow-g': '6px 6px 0 #ff6b35',
    },
    dark: {
      paper: '#12122a', paper2: '#1d1d3d', card: '#1a1a38', 'shelf-band': '#0c0c1f',
      ink: '#f4f0e6', ink2: '#d6d2e8', muted: '#9c9cba', faint: '#66668a', line: '#2e2e55',
      'blue-d': '#b3c0ff', blue: '#8296ff', 'blue-br': '#5f78f5', 'blue-lt': '#34407e', 'blue-tint': '#1e2350',
      'green-d': '#ffa47d', green: '#ff6b35', 'green-br': '#ff9466', 'green-lt': '#6a3320',
      amber: '#ffb000', 'amber-lt': '#ffcc4d',
      btn: '#2f55e4', 'btn-hover': '#4669f0', 'tip-bg': '#26264a', 'line-g': 'rgba(130,150,255,.2)',
      shadow: '4px 4px 0 rgba(0,0,0,.85)',
    },
  },
  'sunbaked': {
    fonts: { disp: '"Source Serif 4",Georgia,serif', ui: '"Archivo",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' },
    dispWeight: 700,
    glow: ['184,80,44,.12', '111,143,104,.10'],
    light: {
      paper: '#f5ede1', paper2: '#ebdfcd', card: '#fffaf3', 'shelf-band': '#ebdfcd',
      ink: '#2b1d16', ink2: '#4a362b', muted: '#7d6a5c', faint: '#b3a392', line: '#e6d8c4',
      'blue-d': '#8f3b1f', blue: '#b8502c', 'blue-br': '#d77a55', 'blue-lt': '#f0c3ad', 'blue-tint': '#f8e6dc',
      'green-d': '#4f6b4a', green: '#6f8f68', 'green-br': '#94b08c', 'green-lt': '#c9d8c2',
      amber: '#c98a1a', 'amber-lt': '#e2ab4a',
      btn: '#8f3b1f', 'btn-hover': '#6f2c16', 'tip-bg': '#2b1d16', 'line-g': 'rgba(184,80,44,.16)',
      shadow: '0 1px 2px rgba(43,29,22,.06),0 10px 30px rgba(43,29,22,.08)', 'shadow-g': '0 8px 28px rgba(184,80,44,.2)',
    },
    dark: {
      paper: '#1a1411', paper2: '#261d18', card: '#211915', 'shelf-band': '#120d0b',
      ink: '#f1e7da', ink2: '#d6c8b7', muted: '#a3958a', faint: '#6f625a', line: '#3a2d26',
      'blue-d': '#f2a585', blue: '#e48a65', 'blue-br': '#c96a45', 'blue-lt': '#6a3522', 'blue-tint': '#2e1d15',
      'green-d': '#a9c3a0', green: '#8aa882', 'green-br': '#6f8f68', 'green-lt': '#3a4a36',
      amber: '#e2ab4a', 'amber-lt': '#f0c470',
      btn: '#b8502c', 'btn-hover': '#cc5e37', 'tip-bg': '#33271f', 'line-g': 'rgba(228,138,101,.18)',
    },
  },
};


// Colour variations of the shortlisted styles: same type and structure as the base, only
// palette tokens change. `base` lets the per-style extras below cover the variants too.
const VARIANTS = {
  'editorial-oxblood': { base: 'editorial',
    light: { paper: '#f8f5ef', paper2: '#efeae1', card: '#fffdf9', line: '#e3dcd0', ink: '#16110f', ink2: '#33291f',
      'blue-d': '#6e1620', blue: '#8c1c24', 'blue-br': '#b34a52', 'blue-lt': '#e7c2c4', 'blue-tint': '#f8ecec', amber: '#8c1c24', 'amber-lt': '#b34a52', 'btn-hover': '#6e1620' },
    dark: { 'blue-d': '#f0a0a6', blue: '#d9707a', 'blue-br': '#b34a52', 'blue-lt': '#4d1a1e', 'blue-tint': '#25110f', amber: '#d9707a', 'amber-lt': '#f0a0a6', btn: '#8c1c24', 'btn-hover': '#a3262f' } },
  'editorial-tangerine': { base: 'editorial',
    light: { paper: '#ffffff', paper2: '#f4f3f0', card: '#ffffff', line: '#e6e3dd',
      'blue-d': '#b23e0c', blue: '#d9541e', 'blue-br': '#f08250', 'blue-lt': '#f8cdb5', 'blue-tint': '#fdf0e8', amber: '#d9541e', 'amber-lt': '#f08250', 'btn-hover': '#b23e0c' },
    dark: { 'blue-d': '#ffb08a', blue: '#ff8a52', 'blue-br': '#e0662d', 'blue-lt': '#5a2a14', 'blue-tint': '#2a170d', amber: '#ff8a52', 'amber-lt': '#ffb08a', btn: '#d9541e', 'btn-hover': '#ea6630' } },
  'broadsheet-salmon': { base: 'broadsheet',
    light: { paper: '#fbeee2', paper2: '#f3e0cf', card: '#fff8f1', 'shelf-band': '#f3e0cf', line: '#e6d2bf', 'blue-tint': '#ffe7c7',
      green: '#ff9e1b', 'green-br': '#ffb84d', amber: '#e07f00', 'amber-lt': '#ff9e1b' },
    dark: { paper: '#140f0c', paper2: '#211914', card: '#1a1410', 'blue-tint': '#2e1f0e', green: '#ff9e1b', 'green-br': '#ffb84d', amber: '#ff9e1b', 'amber-lt': '#ffb84d', btn: '#ff9e1b', 'btn-hover': '#ffb84d' } },
  'broadsheet-bluepencil': { base: 'broadsheet',
    light: { paper: '#f6f7f8', paper2: '#eaecef', card: '#ffffff', 'shelf-band': '#eaecef', line: '#d6dadf', 'blue-tint': '#e4f1ff',
      green: '#7cc4ff', 'green-br': '#a6d6ff', amber: '#2f8ad6', 'amber-lt': '#7cc4ff' },
    dark: { paper: '#0b0d10', paper2: '#171a1f', card: '#121418', 'blue-tint': '#0f2233', green: '#5bb4ff', 'green-br': '#8ccbff', amber: '#5bb4ff', 'amber-lt': '#8ccbff', btn: '#5bb4ff', 'btn-hover': '#8ccbff' } },
  'reading-room-navy': { base: 'reading-room',
    light: { ink: '#1a2230', ink2: '#323d4f', muted: '#626b78',
      'blue-d': '#1c2f4a', blue: '#2b4568', 'blue-br': '#5d7aa0', 'blue-lt': '#bccbdd', 'blue-tint': '#e8edf4', btn: '#1c2f4a', 'btn-hover': '#122036', 'tip-bg': '#1a2230', 'line-g': 'rgba(43,69,104,.16)', 'shadow-g': '0 8px 28px rgba(43,69,104,.18)' },
    dark: { paper: '#10141b', paper2: '#1b212b', card: '#161b24', line: '#2a313d',
      'blue-d': '#b5c8e3', blue: '#8eabd3', 'blue-br': '#6a8bb8', 'blue-lt': '#2f4260', 'blue-tint': '#1a2333', btn: '#2b4568', 'btn-hover': '#3a5a85', 'tip-bg': '#242b37' } },
  'reading-room-olive': { base: 'reading-room',
    light: { paper: '#f4f0e3', ink: '#262619', ink2: '#3e3e2a', muted: '#6d6c58',
      'blue-d': '#434f1d', blue: '#5b6b2f', 'blue-br': '#8a9a58', 'blue-lt': '#d2d9b3', 'blue-tint': '#eef0e2',
      'green-d': '#8a4a22', green: '#b86b3a', 'green-br': '#d08a5a', 'green-lt': '#ecc9ae', amber: '#b86b3a', 'amber-lt': '#d08a5a',
      btn: '#434f1d', 'btn-hover': '#323b15', 'tip-bg': '#262619', 'line-g': 'rgba(91,107,47,.16)', 'shadow-g': '0 8px 28px rgba(91,107,47,.18)' },
    dark: { paper: '#13140d', paper2: '#1f2116', card: '#191b12', line: '#2f3222',
      'blue-d': '#cdd89e', blue: '#aebd74', 'blue-br': '#8a9a58', 'blue-lt': '#3d4522', 'blue-tint': '#22261a',
      'green-d': '#e6a87e', green: '#d08a5a', amber: '#d08a5a', 'amber-lt': '#e6a87e', btn: '#5b6b2f', 'btn-hover': '#6d7f3a', 'tip-bg': '#272a1c' } },
};
for (const [k, v] of Object.entries(VARIANTS)) {
  const b = STYLES[v.base];
  STYLES[k] = { ...b, base: v.base, light: { ...b.light, ...v.light }, dark: { ...b.dark, ...v.dark } };
}

// Final round (20 Dec): Tangerine colours on the CURRENT type and shapes (Archivo + Inter,
// rounded cards), with a much lighter band behind cover grids. keepType skips the serif swap.
const CUR_FONTS = { disp: '"Archivo",system-ui,sans-serif', ui: '"Archivo",system-ui,sans-serif', body: '"Inter",system-ui,sans-serif' };
const TANG_LIGHT = {
  paper: '#ffffff', paper2: '#f3f2ef', card: '#ffffff', 'shelf-band': '#fafaf8',
  ink: '#16161a', ink2: '#33343a', muted: '#666870', faint: '#a6a8ae', line: '#e7e6e2',
  'blue-d': '#b23e0c', blue: '#d9541e', 'blue-br': '#f08250', 'blue-lt': '#f8cdb5', 'blue-tint': '#fdf2eb',
  'green-d': '#16161a', green: '#d9541e', 'green-br': '#f08250', 'green-lt': '#e7e6e2',
  amber: '#d9541e', 'amber-lt': '#f08250',
  btn: '#16161a', 'btn-hover': '#b23e0c', 'tip-bg': '#16161a', 'line-g': 'rgba(217,84,30,.16)',
  shadow: '0 1px 2px rgba(22,22,26,.04),0 8px 24px rgba(22,22,26,.06)', 'shadow-g': '0 8px 24px rgba(217,84,30,.18)',
};
const TANG_DARK = {
  paper: '#121214', paper2: '#1d1d21', card: '#18181b', 'shelf-band': '#151517',
  ink: '#f2f1ee', ink2: '#cfcec9', muted: '#9a9a9f', faint: '#69696e', line: '#2a2a2f',
  'blue-d': '#ffb08a', blue: '#ff8a52', 'blue-br': '#e0662d', 'blue-lt': '#5a2a14', 'blue-tint': '#2a170d',
  'green-d': '#f2f1ee', green: '#ff8a52', 'green-br': '#e0662d', 'green-lt': '#2a2a2f',
  amber: '#ff8a52', 'amber-lt': '#ffb08a',
  btn: '#d9541e', 'btn-hover': '#ea6630', 'tip-bg': '#26262b', 'line-g': 'rgba(255,138,82,.18)',
  shadow: '0 1px 2px rgba(0,0,0,.4),0 10px 30px rgba(0,0,0,.35)',
};
Object.assign(STYLES, {
  'tangerine': { fonts: CUR_FONTS, keepType: true, glow: ['0,0,0,0', '0,0,0,0'], light: TANG_LIGHT, dark: TANG_DARK },
  'tangerine-bold': { fonts: CUR_FONTS, keepType: true, glow: ['0,0,0,0', '0,0,0,0'],
    light: { ...TANG_LIGHT, 'shelf-band': '#ffffff', btn: '#d9541e', 'btn-hover': '#b23e0c' },
    dark: { ...TANG_DARK, 'shelf-band': '#121214' } },
  'tangerine-warm': { fonts: CUR_FONTS, keepType: true, glow: ['217,84,30,.05', '0,0,0,0'],
    light: { ...TANG_LIGHT, paper: '#fcfaf6', paper2: '#f2eee6', card: '#ffffff', 'shelf-band': '#f7f4ee', line: '#e9e4da',
      ink: '#1c1916', ink2: '#3a352f', muted: '#6e675e', 'blue-d': '#a8400f', blue: '#d35a22', 'blue-tint': '#fbefe6' },
    dark: { ...TANG_DARK, paper: '#141210', paper2: '#211e1a', card: '#1a1815', 'shelf-band': '#171512', line: '#2e2a25' } },
});


// Round 4 (20 Dec): look locked = Tangerine A (current type/shapes, black buttons) with NO band
// behind cover grids. Only the accent hue varies. accent = text-safe on white, bright = logo
// and fills, soft = third logo book. The logo becomes ink + bright + soft.
const HUES = {
  'tan-tangerine': { accent: '#d9541e', deep: '#b23e0c', bright: '#ec6a2c', soft: '#f7b896', tint: '#fdf2eb', darkAccent: '#ff8a52', darkDeep: '#ffb08a' },
  'tan-saffron':   { accent: '#c46a00', deep: '#9c5300', bright: '#f28c0f', soft: '#ffcf8f', tint: '#fff4e6', darkAccent: '#ffa63d', darkDeep: '#ffc47a' },
  'tan-marigold':  { accent: '#946a00', deep: '#7a5600', bright: '#f2b705', soft: '#ffe17d', tint: '#fff8de', darkAccent: '#f5c638', darkDeep: '#ffdb73', onAccent: '#16161a' },
  'tan-cobalt':  { accent: '#2450d8', deep: '#1a3cae', bright: '#3563f0', soft: '#a9bcf7', tint: '#eef2fe', darkAccent: '#7d9bff', darkDeep: '#a9bcff' },
  'tan-teal':    { accent: '#0b7f81', deep: '#076466', bright: '#12a3a5', soft: '#94d9d6', tint: '#e8f6f5', darkAccent: '#3fc4c2', darkDeep: '#7fdad7' },
  'tan-emerald': { accent: '#17834a', deep: '#11683a', bright: '#22a861', soft: '#9ddbb5', tint: '#e9f6ee', darkAccent: '#4fcb86', darkDeep: '#88dfae' },
  'tan-violet':  { accent: '#6440d6', deep: '#4e2fb0', bright: '#7b57f0', soft: '#c6b6fa', tint: '#f2eefe', darkAccent: '#a68cff', darkDeep: '#c4b3ff' },
  'tan-berry':   { accent: '#c0185a', deep: '#9a1047', bright: '#e0236d', soft: '#f5a9c6', tint: '#fdecf3', darkAccent: '#ff6b9d', darkDeep: '#ff9dbe' },
  // The live site's own green (--green #2f9e6b / --green-lt #a9dcc1) on the locked look.
  'tan-sitegreen': { accent: '#22804f', deep: '#1b6a41', bright: '#2f9e6b', soft: '#a9dcc1', tint: '#eaf6ef', darkAccent: '#5cb98c', darkDeep: '#a9dcc1' },
  'tan-persimmon': { accent: '#cc3b22', deep: '#a82c16', bright: '#ec4b2e', soft: '#f6ab9b', tint: '#fdeeea', darkAccent: '#ff7a5e', darkDeep: '#ffa590' },
};
for (const [k, h] of Object.entries(HUES)) {
  STYLES[k] = { fonts: CUR_FONTS, keepType: true, glow: ['0,0,0,0', '0,0,0,0'], logo: true, onAccentLight: h.onAccent,
    light: { ...TANG_LIGHT, 'shelf-band': '#ffffff',
      'blue-d': h.deep, blue: h.accent, 'blue-br': h.bright, 'blue-lt': h.soft, 'blue-tint': h.tint,
      green: h.bright, 'green-br': h.soft, amber: h.bright, 'amber-lt': h.soft, 'btn-hover': h.deep,
      'logo-1': '#16161a', 'logo-2': h.bright, 'logo-3': h.soft,
      'line-g': 'rgba(0,0,0,.1)', 'shadow-g': '0 8px 24px rgba(22,22,26,.12)' },
    dark: { ...TANG_DARK, 'shelf-band': '#121214',
      'blue-d': h.darkDeep, blue: h.darkAccent, 'blue-br': h.bright, green: h.bright, amber: h.bright,
      btn: '#f2f1ee', 'btn-hover': h.darkDeep, 'logo-1': '#f2f1ee', 'logo-2': h.bright, 'logo-3': h.soft },
    darkInk: '#121214' };
}

const of = (base) => Object.keys(STYLES).filter(k => k === base || STYLES[k].base === base).map(k => `:root[data-style="${k}"]`);
const each = (base, rule) => of(base).map(r => rule(r)).join('\n');

const CARDS = '.stat,.feat-card,.pickcard,.bookshelf-unit,.yir-card,.yir-hero,.sheet,.ft-card,.lead-stats,.feature,.feat-panel,.panel,.nowcard,.acard,.booksheet,.matrix-wrap,.search-panel';
const DISPLAY = 'h1,h2,h3,.disp,.ft-title,.pc-t,.yir-yr,.yir-hero-n,.stat .big,.rc-year,.now-t,.sheet h2,.apop-title h2';
const ON_ACCENT = '.chip.on,.fpill .fx,.section-head .more,.rec-submit,.lensbar .lreset:hover,.showmore:hover,.tab.recapbtn:hover,.tab.copylink:hover,.rb-dl,footer.ft .ft-li:hover,.ft-tag,.latest-cue,.tagchip:hover,.browse-all,a.browse-all,.ctabtn,.navrec';

const ON_BLUE = '.chip.on,.fpill .fx,.rec-submit,.lensbar .lreset:hover,.showmore:hover,.tab.recapbtn:hover,.tab.copylink:hover,.rb-dl,footer.ft .ft-li:hover,.ft-tag,.latest-cue,.tagchip:hover';
const decl = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';');
const bodyBg = (g) => `radial-gradient(140% 90% at 92% -10%, rgba(${g[0]}) 0%, transparent 52%),radial-gradient(120% 80% at -10% 0%, rgba(${g[1]}) 0%, transparent 45%),var(--paper)`;
const darkSel = (s, rest = '') => [`:root[data-style="${s}"][data-theme="dark"]${rest}`];
const darkMedia = (s, rest = '') => `:root[data-style="${s}"]:not([data-theme="light"])${rest}`;

let css = `/* GENERATED by tools/style-explore.mjs — exploration branch only. */\n${FONTS}\n`;
// Shared: surfaces that were hardcoded to the original cream/blue.
css += `:root[data-style] nav,:root[data-style] .navmenu{background:color-mix(in srgb,var(--paper) 86%,transparent)}
:root[data-style] .lensbar{background:color-mix(in srgb,var(--card) 92%,transparent)}
:root[data-style] .recap-card{background:linear-gradient(150deg,var(--btn),var(--blue) 55%,var(--green))}
:root[data-style] .browse-all{box-shadow:var(--shadow-g)}
:root[data-style] .yir-hero:hover,:root[data-style] .stat:hover{box-shadow:var(--shadow-g)}
:root[data-style] body{font-family:var(--f-body)}
:root[data-style] .brand .logo rect:nth-of-type(1){fill:var(--blue)}
:root[data-style] .brand .logo rect:nth-of-type(2){fill:var(--blue-br)}
:root[data-style] .brand .logo rect:nth-of-type(3){fill:var(--green)}
`;

for (const [s, st] of Object.entries(STYLES)) {
  const base = `--f-disp:${st.fonts.disp};--f-ui:${st.fonts.ui};--f-body:${st.fonts.body}`;
  css += `\n/* ---------------------------------------------------------------- ${s} */\n`;
  css += `:root[data-style="${s}"]{${base};${decl(st.light)}}\n`;
  const darkTokens = `color-scheme:dark;${decl(st.dark)}`;
  css += `${darkSel(s)}{${darkTokens}}\n@media (prefers-color-scheme: dark){${darkMedia(s)}{${darkTokens}}}\n`;
  css += `:root[data-style="${s}"] body{background:${bodyBg(st.glow)};${st.bodySize ? `font-size:${st.bodySize};` : ''}}\n`;
  const dg = st.darkGlow || st.glow;
  css += `${darkSel(s, ' body')}{background:${bodyBg(dg)}}\n@media (prefers-color-scheme: dark){${darkMedia(s, ' body')}{background:${bodyBg(dg)}}}\n`;
  if (!st.keepType) css += `:root[data-style="${s}"] :is(${DISPLAY}){font-family:var(--f-disp);font-weight:${st.dispWeight};letter-spacing:${st.fonts.disp.includes('Grotesk') ? '-.03em' : '-.01em'}}\n`;
  if (st.logo) css += `:root[data-style="${s}"] .brand .logo rect:nth-of-type(1){fill:var(--logo-1)}:root[data-style="${s}"] .brand .logo rect:nth-of-type(2){fill:var(--logo-2)}:root[data-style="${s}"] .brand .logo rect:nth-of-type(3){fill:var(--logo-3)}\n`;
  if (st.onAccentLight) css += `:root[data-style="${s}"] :is(${ON_BLUE}){color:${st.onAccentLight}}\n`;
  if (st.darkInk) {
    css += `${darkSel(s, ` :is(${ON_ACCENT})`)}{color:${st.darkInk}}\n@media (prefers-color-scheme: dark){${darkMedia(s, ` :is(${ON_ACCENT})`)}{color:${st.darkInk}}}\n`;
  }
}

// Per-style character beyond tokens.
css += `
/* editorial family: hairlines instead of soft shadows, squarer corners */
${Object.keys(STYLES).filter(k => STYLES[k].family === 'editorial').map(k => `:root[data-style="${k}"]`).map(r => `${r} .kicker{letter-spacing:.16em}
${r} :is(${CARDS}){border-radius:4px}
${r} :is(.browse-all,.section-head .more,.ctabtn,.navrec,.chip,.tagchip){border-radius:3px}
${r} .bookshelf-unit::before,${r} .yir-card::before{background:var(--ink);height:2px}`).join('\n')}
${[...of('editorial'), ':root[data-style="editorial-blue"]'].map(r => `${r} .hero h1`).join(',')}{font-weight:500;font-style:italic;letter-spacing:-.015em}
/* broadsheet: double rule under the nav, heavy rules, yellow highlighter behind kickers */
${each('broadsheet', r => `${r} nav{border-bottom:3px double var(--ink)}
${r} :is(.lead-stats,.feature,.feat-panel,.pickcard){border-color:var(--ink)}
${r} .bookshelf-unit::before{height:4px}
${r} .hero h1{letter-spacing:-.025em}
${r} .kicker{background:linear-gradient(transparent 55%,var(--green) 55%);color:var(--ink);padding:0 2px}`)}
/* swiss: flat, gridded, all-square, tight caps */
:root[data-style="swiss"] :is(${CARDS},.browse-all,.section-head .more,.ctabtn,.navrec,.chip,.tagchip,.themebtn){border-radius:0}
:root[data-style="swiss"] :is(.lead-stats,.feature,.feat-panel,.pickcard){border-color:var(--ink)}
:root[data-style="swiss"] .bookshelf-unit::before{background:var(--blue);height:6px;border-radius:0}
:root[data-style="swiss"] .hero h1{letter-spacing:-.045em;font-size:clamp(2.4rem,6vw,4.2rem)}
:root[data-style="swiss"] .kicker{color:var(--blue)}
/* riso: ink outlines + offset shadows, pill buttons */
:root[data-style="riso"] :is(.lead-stats,.feature,.feat-panel,.pickcard){border:2px solid var(--ink)}
:root[data-style="riso"] .bookshelf-unit::before,:root[data-style="riso"] .yir-card::before{background:linear-gradient(90deg,var(--blue) 0 50%,var(--green) 50% 100%);height:6px}
:root[data-style="riso"] :is(.browse-all,.section-head .more,.ctabtn,.navrec){border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink)}
:root[data-style="riso"] .kicker{color:var(--green-d)}
/* midnight: lamp-glow on the featured cover */
:root[data-style="midnight"] .ft-cover .cover{box-shadow:0 18px 40px rgba(0,0,0,.35),0 0 60px rgba(232,169,58,.12)}
`;

fs.writeFileSync(new URL('../src/styles/explore.css', import.meta.url), css);
console.log('wrote src/styles/explore.css', css.length, 'bytes');
