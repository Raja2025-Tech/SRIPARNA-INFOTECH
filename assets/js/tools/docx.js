/* Tiny DOCX writer (Office Open XML) on top of SIT.zip.
   blocks: [{t:'p', text, size, bold, outline, align}, {t:'img', blob, w, h}, {t:'break'}] */
(function () {
    'use strict';
    const x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const EMU = 9525; // per px at 96 dpi
    async function build(blocks, opt) {
        opt = opt || {};
        const media = []; let body = '', id = 1;
        const mar = opt.margin == null ? 1134 : opt.margin; // twips (1134 = 2 cm)
        const pageW = 11906, usable = (pageW - 2 * mar) / 1440 * 96; // px
        for (const b of blocks) {
            if (b.t === 'break') { body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; continue; }
            if (b.t === 'img') {
                const n = media.length + 1, rid = 'rIdImg' + n, ext = b.blob.type === 'image/png' ? 'png' : 'jpeg';
                media.push({ name: 'word/media/image' + n + '.' + ext, blob: b.blob, rid, ext });
                const k = Math.min(1, usable / b.w), cx = Math.round(b.w * k * EMU), cy = Math.round(b.h * k * EMU);
                body += '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + (id++) + '" name="Picture ' + n + '"/>' +
                    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + n + '" name="image' + n + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
                    '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
                continue;
            }
            const sz = Math.round((b.size || 11) * 2);
            const ppr = '<w:pPr>' + (b.outline != null ? '<w:outlineLvl w:val="' + b.outline + '"/>' : '') + (b.align ? '<w:jc w:val="' + b.align + '"/>' : '') + '<w:spacing w:after="' + (b.after == null ? 120 : b.after) + '"/></w:pPr>';
            const rpr = '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Nirmala UI"/>' + (b.bold ? '<w:b/><w:bCs/>' : '') + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>';
            const runs = String(b.text || '').split('\n').map((line, i) => (i ? '<w:r>' + rpr + '<w:br/></w:r>' : '') + '<w:r>' + rpr + '<w:t xml:space="preserve">' + x(line) + '</w:t></w:r>').join('');
            body += '<w:p>' + ppr + runs + '</w:p>';
        }
        const doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>' + body +
            '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + mar + '" w:right="' + mar + '" w:bottom="' + mar + '" w:left="' + mar + '" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>';
        const types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
        const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
        const drels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + media.map(m => '<Relationship Id="' + m.rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="' + m.name.replace('word/', '') + '"/>').join('') + '</Relationships>';
        const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + x(opt.title || 'Document') + '</dc:title><dc:creator>Sriparna Infotech Digital Tools</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created></cp:coreProperties>';
        const T = s => new Blob([s], { type: 'application/xml' });
        const files = [{ name: '[Content_Types].xml', blob: T(types) }, { name: '_rels/.rels', blob: T(rels) }, { name: 'docProps/core.xml', blob: T(core) }, { name: 'word/document.xml', blob: T(doc) }, { name: 'word/_rels/document.xml.rels', blob: T(drels) }, ...media.map(m => ({ name: m.name, blob: m.blob }))];
        const z = await window.SIT.zip(files);
        return new Blob([z], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    }
    window.SIDOCX = { build };
})();
