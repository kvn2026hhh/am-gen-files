const sqlSiniestrosReembolso = (limit) => `
    SELECT 
    m.sclaim_code AS numero_siniestro,
    sc.ssub_claim_code AS subsiniestro,
    c.sdescripcion AS tipo_documento_lesionado,
    pd.sdocument_number AS documento_lesionado,
    CONCAT_WS(' ', p.sfirst_name, p.ssecond_name, p.spaternal_surname, p.smaternal_surname) AS nombre_apellido_lesionado
  FROM claim m
  INNER JOIN sub_claim sc 
    ON sc.sclaim_code = m.sclaim_code
  INNER JOIN person p 
    ON p.nid_person = sc.nid_person
  INNER JOIN person_document pd 
    ON pd.nid_person = p.nid_person 
    AND pd.nstatus = 1
  INNER JOIN configs c 
    ON c.scodigo = pd.ndocument_type::text 
    AND c.stabla = 'TIPO_DOCUMENTO' 
    AND c.nestado = 1
  WHERE m.nstatus_id = 1
    AND pd.ndocument_type IN (1, 2, 3, 4)
  ORDER BY RANDOM()
  LIMIT ${limit};
`;

const sqlSiniestrosCredito = (limit) => `
  SELECT 
    i.nruc AS ruc_emisor,
    COALESCE(NULLIF(TRIM(i.scompany_name), ''), i.sestablishment_name) AS razon_social,
    m.sclaim_code AS numero_siniestro,
    sc.ssub_claim_code AS subsiniestro,
    c.sdescripcion AS tipo_documento_lesionado,
    pd.sdocument_number AS documento_lesionado,
    CONCAT_WS(' ', p.sfirst_name, p.ssecond_name, p.spaternal_surname, p.smaternal_surname) AS nombre_apellido_lesionado,
    t.sguarantee_letter_code AS carta_garantia
  FROM transactions t
  INNER JOIN ipress i 
    ON i.nid_ipress = t.nid_ipress 
    AND i.nstatus = 1
    AND i.nruc IS NOT NULL
  INNER JOIN sub_claim sc 
    ON sc.nid_subclaim = t.nid_subclaim
  INNER JOIN claim m 
    ON m.sclaim_code = sc.sclaim_code 
    AND m.nstatus_id = 1
  INNER JOIN person p 
    ON p.nid_person = sc.nid_person
  INNER JOIN person_document pd 
    ON pd.nid_person = p.nid_person 
    AND pd.nstatus = 1
  INNER JOIN configs c 
    ON c.scodigo = pd.ndocument_type::text 
    AND c.stabla = 'TIPO_DOCUMENTO' 
    AND c.nestado = 1
  WHERE t.ntransaction_type = 1
    AND t.nstatus = 1
    AND t.sguarantee_letter_code IS NOT NULL
    AND pd.ndocument_type IN (1, 2, 3, 4)
  ORDER BY RANDOM()
  LIMIT ${limit};
`;

const sqlIpress = () => `
  SELECT 
    nruc AS ruc_emisor,
    COALESCE(NULLIF(TRIM(scompany_name), ''), sestablishment_name) AS razon_social
  FROM ipress
  WHERE nstatus = 1
    AND nruc IS NOT NULL
  LIMIT 200;
`;

const sqlTiposAtencion = () => `
  SELECT 
    sdescripcion AS tipo_atencion
  FROM configs
  WHERE stabla = 'TIPO_ATENCION'
    AND nestado = 1
    AND sdescripcion IS NOT NULL;
`;

module.exports = { sqlSiniestrosReembolso, sqlSiniestrosCredito, sqlIpress, sqlTiposAtencion }