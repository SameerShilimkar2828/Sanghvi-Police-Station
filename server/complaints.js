'use strict';
// Shared complaint creation (used by the public and staff routes).
const { db, nextReference } = require('./db');
const C = require('./constants');
const { bad, sniffMime } = require('./validate');

function saveAttachments(complaintId, files) {
  const ins = db.prepare('INSERT INTO attachments(complaint_id,filename,mime,size,data) VALUES(?,?,?,?,?)');
  for (const f of files || []) {
    const mime = sniffMime(f.buffer);
    if (!mime) throw bad('FILE_TYPE');
    const name = (f.originalname || 'file').replace(/[^\w.\- ]+/g, '_').slice(0, 80);
    ins.run(complaintId, name, mime, f.size, f.buffer);
  }
}

function createComplaint(fields, extra, files) {
  if (files && files.length > C.MAX_FILES) throw bad('TOO_MANY_FILES');
  for (const f of files || []) if (!sniffMime(f.buffer)) throw bad('FILE_TYPE');
  return db.transaction(() => {
    const reference = nextReference(C.REF_PREFIX);
    const r = db.prepare(`INSERT INTO complaints
      (reference,source,record_type,complainant_name,mobile,email,address,incident_at,incident_place,locality,category,description,
       bns_section,status,assigned_to,fir_no,fir_year,lang,created_by)
      VALUES (@reference,@source,@record_type,@complainant_name,@mobile,@email,@address,@incident_at,@incident_place,@locality,@category,@description,
       @bns_section,@status,@assigned_to,@fir_no,@fir_year,@lang,@created_by)`)
      .run({ bns_section: null, assigned_to: null, fir_no: null, fir_year: null, created_by: null, record_type: 'complaint', status: 'RECEIVED', lang: null, ...fields, ...extra, reference });
    const id = Number(r.lastInsertRowid);
    db.prepare('INSERT INTO complaint_updates(complaint_id,user_id,status,note,public_visible) VALUES(?,?,?,?,1)')
      .run(id, extra.created_by ?? null, extra.status || 'RECEIVED', null);
    saveAttachments(id, files);
    return { id, reference };
  })();
}
module.exports = { createComplaint };
