'use strict';
// Single place to rename the station or change lists. Display labels are translated on the client (public/js/i18n.js).
module.exports = {
  STATION_NAME: 'Sanghvi Police Station',
  AREA: 'Pimpri-Chinchwad, Maharashtra',
  REF_PREFIX: 'SPS',
  STATUSES: ['RECEIVED', 'VERIFICATION', 'REGISTERED', 'INVESTIGATION', 'CHARGESHEETED', 'CLOSED', 'REJECTED'],
  RANKS: ['CONSTABLE', 'HEAD_CONSTABLE', 'ASI', 'PSI', 'MARSHAL', 'DB_STAFF', 'API', 'PI', 'SPI'],
  DUTY_ROLES: ['INVESTIGATING_OFFICER', 'DUTY_OFFICER', 'STATION_DIARY', 'BEAT_MARSHAL', 'DB_SQUAD', 'READER', 'HELPDESK', 'TRAFFIC', 'OTHER'],
  POSTINGS: ['STATION_HOUSE', 'INVESTIGATION', 'DB_SQUAD', 'NIGHT_PATROL', 'BEAT_CHOWKY', 'WOMEN_HELPDESK', 'TRAFFIC_BRANCH', 'OTHER'],
  ACCESS_ROLES: ['staff', 'admin'],
  // Categories open to the public: general complaints only. No BNS / criminal classification.
  PUBLIC_CATEGORIES: ['LOST_PROPERTY', 'NUISANCE', 'TRAFFIC', 'SUSPICIOUS', 'NEIGHBOUR', 'HARASSMENT_GENERAL', 'CYBER_GENERAL', 'INCIDENT_REPORT', 'OTHER'],
  // Staff-only categories that classify a criminal offence and need a BNS section.
  CRIMINAL_CATEGORIES: ['BODY', 'WOMEN_CHILD', 'PROPERTY', 'CHEATING_FORGERY', 'PUBLIC_ORDER', 'OTHER_BNS'],
  LOCALITIES: ['SANGHVI', 'PIMPLE_GURAV', 'PIMPLE_SAUDAGAR', 'PIMPLE_NILAKH', 'KASARWADI', 'DAPODI', 'JUNI_SANGHVI', 'NEW_SANGHVI', 'BOPODI', 'OTHER_PCMC'],
  MAX_FILES: 3,
  MAX_FILE_BYTES: 5 * 1024 * 1024,
};
