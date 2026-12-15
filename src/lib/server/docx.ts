// Adapted from BartolomeiLuca/avventure-tecniche-app d1ccd0c.
/* Scrive un file Word (.docx) senza librerie: pochi blocchi (titoli, paragrafi, elenchi, tabelle) e uno zip non compresso. */
const enc = new TextEncoder();
type Style = { b?: boolean; i?: boolean; caps?: boolean; color?: string; sp?: number; sz?: number };
export type Block =
  | { t: 'cover'; kicker: string; title: string; sub: string }
  | { t: 'h1'; anchor: string; num: string; text: string }
  | { t: 'h2'; text: string }
  | { t: 'mom'; title: string; when: string; text: string | null }
  | { t: 'lab'; label: string; text: string }
  | { t: 'p'; text: string; i?: boolean }
  | { t: 'table'; widths: number[]; rows: unknown[][]; head?: boolean };
const X = (s: unknown) =>
  String(s ?? '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function zip(files: [string, string][]) {
  const parts = [];
  const cen = [];
  let off = 0;
  const u16 = (n: number) => [n & 255, (n >> 8) & 255];
  const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const [name, text] of files) {
    const nm = enc.encode(name);
    const data = enc.encode(text);
    const crc = crc32(data);
    const head = new Uint8Array([
      0x50,
      0x4b,
      3,
      4,
      20,
      0,
      0,
      8,
      0,
      0,
      0,
      0,
      33,
      0,
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(nm.length),
      0,
      0,
    ]);
    parts.push(head, nm, data);
    cen.push(
      new Uint8Array([
        0x50,
        0x4b,
        1,
        2,
        20,
        0,
        20,
        0,
        0,
        8,
        0,
        0,
        0,
        0,
        33,
        0,
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(nm.length),
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        ...u32(off),
      ]),
      nm,
    );
    off += head.length + nm.length + data.length;
  }
  const cl = cen.reduce((s, x) => s + x.length, 0);
  const end = new Uint8Array([
    0x50,
    0x4b,
    5,
    6,
    0,
    0,
    0,
    0,
    ...u16(files.length),
    ...u16(files.length),
    ...u32(cl),
    ...u32(off),
    0,
    0,
  ]);
  return new Blob([...parts, ...cen, end], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

const FONT = 'Montserrat';
const FOREST = '095738';
const GREY = '446458';
const fnt = `<w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}" w:eastAsia="${FONT}"/>`;
const run = (t: unknown, o: Style = {}) =>
  `<w:r><w:rPr>${fnt}${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.caps ? '<w:caps/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sp ? `<w:spacing w:val="${o.sp}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>`;
const runs = (text: unknown, o: Style) =>
  String(text ?? '')
    .split('\n')
    .map((l, i) => (i ? '<w:r><w:br/></w:r>' : '') + run(l, o))
    .join('');
const para = (inner: string, style: string, extra = '') =>
  `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>${inner}</w:p>`;
const bd = (side: string, sz: number, col: string, space = 0) =>
  `<w:${side} w:val="single" w:sz="${sz}" w:space="${space}" w:color="${col}"/>`;

function table(rows: unknown[][], widths: number[], head: boolean) {
  const tot = widths.reduce((a, b) => a + b, 0);
  const cell = (t: unknown, w: number, h: boolean, z: boolean) =>
    `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${h ? FOREST : z ? 'FEF2E9' : 'FFFFFF'}"/><w:tcMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr>${para(runs(t, { b: h, sz: h ? 16 : 18, color: h ? 'FFFFFF' : '24302A', caps: h, sp: h ? 10 : 0 }), '', '<w:spacing w:before="0" w:after="0"/>')}</w:tc>`;
  const b = ['top', 'bottom', 'insideH'].map((x) => bd(x, 4, 'BDDDCF')).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${tot}" w:type="dxa"/><w:tblBorders>${b}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.map((r, i) => `<w:tr><w:trPr><w:cantSplit/>${i === 0 && head ? '<w:tblHeader/>' : ''}</w:trPr>${r.map((c, j) => cell(c, widths[j], head && i === 0, i % 2 === 0 && i > 0)).join('')}</w:tr>`).join('')}</w:tbl>${para('', '', '<w:spacing w:after="80"/>')}`;
}

/* blocchi: cover, index, h1, h2, mom, lab, p, table */
export function docxBlob(blocks: Block[], o: { accent?: string; footer?: string } = {}) {
  const acc = o.accent || '006D4F';
  let bm = 0;
  const body = blocks
    .map((b) => {
      if (b.t === 'cover')
        return `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="9638"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="9638" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${FOREST}"/><w:tcBorders>${bd('bottom', 36, acc)}</w:tcBorders><w:tcMar><w:top w:w="360" w:type="dxa"/><w:left w:w="400" w:type="dxa"/><w:bottom w:w="360" w:type="dxa"/><w:right w:w="400" w:type="dxa"/></w:tcMar></w:tcPr>${para(runs(b.kicker, { b: true, sz: 15, color: acc === FOREST ? 'FFFFFF' : 'FEF2E9', caps: true, sp: 40 }), '', '<w:spacing w:before="0" w:after="160"/>')}${para(runs(b.title, { b: true, sz: 56, color: 'FFFFFF' }), '', '<w:spacing w:before="0" w:after="120" w:line="240" w:lineRule="auto"/>')}${para(runs(b.sub, { sz: 19, color: 'FEF2E9' }), '', '<w:spacing w:before="0" w:after="0"/>')}</w:tc></w:tr></w:tbl>${para('', '', '<w:spacing w:after="200"/>')}`;
      if (b.t === 'h1') {
        const id = ++bm;
        return para(
          `<w:bookmarkStart w:id="${id}" w:name="${b.anchor}"/>${run(b.num + '  ', { b: true, sz: 30, color: acc })}${run(b.text, { b: true, sz: 28, color: FOREST, caps: true, sp: 10 })}<w:bookmarkEnd w:id="${id}"/>`,
          'Heading1',
          `<w:keepNext/><w:pBdr>${bd('bottom', 12, acc, 4)}</w:pBdr><w:spacing w:before="420" w:after="160"/>`,
        );
      }
      if (b.t === 'h2')
        return para(
          runs(b.text, { b: true, sz: 22, color: acc, caps: true, sp: 30 }),
          'Heading2',
          '<w:keepNext/><w:spacing w:before="240" w:after="80"/>',
        );
      if (b.t === 'mom')
        return (
          para(
            runs(b.title, { b: true, sz: 22, color: FOREST }),
            'Heading3',
            `<w:keepNext/><w:pBdr>${bd('left', 28, acc, 8)}</w:pBdr><w:spacing w:before="200" w:after="0"/><w:ind w:left="160"/>`,
          ) +
          (b.when
            ? para(
                runs(b.when, { sz: 18, color: GREY }),
                '',
                `<w:keepNext/><w:pBdr>${bd('left', 28, acc, 8)}</w:pBdr><w:spacing w:before="0" w:after="40"/><w:ind w:left="160"/>`,
              )
            : '') +
          (b.text
            ? para(
                runs(b.text, { sz: 19, color: '24302A' }),
                '',
                `<w:pBdr>${bd('left', 28, acc, 8)}</w:pBdr><w:spacing w:before="0" w:after="100"/><w:ind w:left="160"/>`,
              )
            : '')
        );
      if (b.t === 'table') return table(b.rows, b.widths, b.head !== false);
      if (b.t === 'lab')
        return (
          para(
            runs(b.label, { b: true, sz: 15, color: acc, caps: true, sp: 30 }),
            '',
            '<w:keepNext/><w:spacing w:before="140" w:after="20"/>',
          ) +
          para(
            runs(b.text, { sz: 20, color: b.text === '—' ? '9DB3A5' : '24302A' }),
            '',
            '<w:spacing w:before="0" w:after="60"/>',
          )
        );
      return para(runs(b.text, { i: b.i, sz: 20, color: '24302A' }), '', '<w:spacing w:after="100"/>');
    })
    .join('');
  const NS =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>${fnt}<w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="it-IT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="1"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="2"/></w:pPr></w:style></w:styles>`;
  const num = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="567" w:hanging="283"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
  const ftr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:pBdr>${bd('top', 4, 'BDDDCF', 6)}</w:pBdr><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs></w:pPr>${run(o.footer || 'Avventure Tecniche · Campo Nazionale 2027', { sz: 14, color: GREY })}<w:r><w:tab/></w:r>${run('Pagina ', { sz: 14, color: GREY })}<w:r><w:rPr>${fnt}<w:color w:val="${GREY}"/><w:sz w:val="14"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr>${fnt}<w:sz w:val="14"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr>${fnt}<w:sz w:val="14"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r>${run('1', { sz: 14, color: GREY })}<w:r><w:rPr>${fnt}<w:sz w:val="14"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const R = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    [
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`,
    ],
    [
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${R}"><Relationship Id="rId1" Type="${RT}/officeDocument" Target="word/document.xml"/></Relationships>`,
    ],
    ['word/document.xml', doc],
    ['word/styles.xml', styles],
    ['word/numbering.xml', num],
    ['word/footer1.xml', ftr],
    [
      'word/_rels/document.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${R}"><Relationship Id="rId1" Type="${RT}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${RT}/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="${RT}/footer" Target="footer1.xml"/></Relationships>`,
    ],
  ]);
}
