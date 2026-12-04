const path = require('path');
const { leerJson, mezclarArray } = require('../utils/fileHelper');

const DATA_DIR = path.join(__dirname, '..', 'data');
const cargarTabla = (archivo) => leerJson(path.join(DATA_DIR, archivo));

function mapearConfigs(configs) {
  const mapTiposDoc = new Map();
  const tiposAtencion = [];

  for (const c of configs) {
    if (c.nestado !== 1) continue;

    if (c.stabla === 'TIPO_DOCUMENTO' && ['1', '2', '3', '4'].includes(String(c.scodigo))) {
      mapTiposDoc.set(String(c.scodigo), c.sdescripcion);
    } else if (c.stabla === 'TIPO_ATENCION' && c.sdescripcion) {
      tiposAtencion.push(c.sdescripcion);
    }
  }

  return { mapTiposDoc, tiposAtencion };
}

function mapearIpress(ipressRaw) {
  const mapIpressPorId = new Map();
  const ipressValidas = [];

  for (const i of ipressRaw) {
    if (i.nstatus !== 1 || !i.nruc) continue;

    const razonSocial = (i.scompany_name && i.scompany_name.trim()) || i.sestablishment_name;
    if (!razonSocial) continue;

    const obj = {
      ruc_emisor: String(i.nruc).trim(),
      razon_social: razonSocial.trim(),
    };

    mapIpressPorId.set(i.nid_ipress, obj);
    if (ipressValidas.length < 200) {
      ipressValidas.push(obj);
    }
  }

  return { mapIpressPorId, ipressValidas };
}

function mapearPersonasYDocs(persons, personDocs, mapTiposDoc) {
  const mapPersonas = new Map();
  for (const p of persons) {
    const nombreCompleto = [
      p.sfirst_name,
      p.ssecond_name,
      p.spaternal_surname,
      p.smaternal_surname,
    ]
      .filter(Boolean)
      .join(' ');
    mapPersonas.set(p.nid_person, nombreCompleto);
  }

  const mapDocsPersona = new Map();
  for (const pd of personDocs) {
    if (pd.nstatus === 1 && mapTiposDoc.has(String(pd.ndocument_type))) {
      mapDocsPersona.set(pd.nid_person, {
        tipo: mapTiposDoc.get(String(pd.ndocument_type)),
        numero: pd.sdocument_number,
      });
    }
  }

  return { mapPersonas, mapDocsPersona };
}

function obtenerDatosJson(limite) {
  const claims = cargarTabla('claim.json');
  const subClaims = cargarTabla('sub_claim.json');
  const persons = cargarTabla('person.json');
  const personDocs = cargarTabla('person_document.json');
  const configs = cargarTabla('configs.json');
  const ipressRaw = cargarTabla('ipress.json');
  const transactions = cargarTabla('transactions.json');

  const { mapTiposDoc, tiposAtencion } = mapearConfigs(configs);
  const { mapIpressPorId, ipressValidas } = mapearIpress(ipressRaw);
  const { mapPersonas, mapDocsPersona } = mapearPersonasYDocs(persons, personDocs, mapTiposDoc);

  const mapClaims = new Map(
    claims.filter((m) => m.nstatus_id === 1).map((m) => [m.sclaim_code, m])
  );

  // Reembolsos válidos
  const mapSubClaimEnriquecido = new Map();
  const reembolsosValidos = [];

  for (const sc of subClaims) {
    const claim = mapClaims.get(sc.sclaim_code);
    const nombrePersona = mapPersonas.get(sc.nid_person);
    const docPersona = mapDocsPersona.get(sc.nid_person);

    if (!claim || !nombrePersona || !docPersona) continue;

    const registro = {
      numero_siniestro: claim.sclaim_code,
      subsiniestro: sc.ssub_claim_code,
      tipo_documento_lesionado: docPersona.tipo,
      documento_lesionado: docPersona.numero,
      nombre_apellido_lesionado: nombrePersona,
    };

    mapSubClaimEnriquecido.set(sc.nid_subclaim, registro);
    reembolsosValidos.push(registro);
  }

  // Créditos válidos
  const creditosValidos = [];
  for (const t of transactions) {
    if (t.ntransaction_type !== 1 || t.nstatus !== 1 || !t.sguarantee_letter_code) continue;

    const ipressData = mapIpressPorId.get(t.nid_ipress);
    const subClaimData = mapSubClaimEnriquecido.get(t.nid_subclaim);
    if (!ipressData || !subClaimData) continue;

    creditosValidos.push({
      ...subClaimData,
      ruc_emisor: ipressData.ruc_emisor,
      razon_social: ipressData.razon_social,
      carta_garantia: t.sguarantee_letter_code,
    });
  }

  const finalCreditos = mezclarArray(creditosValidos).slice(0, limite);
  const finalReembolsos = mezclarArray(reembolsosValidos).slice(0, limite);

  console.log(
    `Modo Offline JSON OK: ${finalCreditos.length} créditos, ${finalReembolsos.length} reembolsos, ${ipressValidas.length} IPRESS, ${tiposAtencion.length} tipos atención.`
  );

  return {
    creditos: finalCreditos,
    reembolsos: finalReembolsos,
    ipress: ipressValidas,
    tiposAtencion: tiposAtencion.length > 0 ? tiposAtencion : ['AMBULATORIA'],
  };
}

module.exports = { obtenerDatosJson };