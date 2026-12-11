function limpiarTextoXml(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto)
    // Elimina caracteres de control invisibles prohibidos en XML 1.0
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();
}

class GeneradorFilas {
  constructor({ creditos, reembolsos, ipress, tiposAtencion }) {
    this.creditos = creditos;
    this.reembolsos = reembolsos;
    this.ipress = ipress;
    this.tiposAtencion = tiposAtencion;

    this.codigosGenerados = new Set();
    this.idxCredito = 0;
    this.idxReembolso = 0;
  }

  generarCodigoUnico(tipoComprobante) {
    const prefijos = tipoComprobante === 'FACTURA' ? ['F0', 'E0'] : ['B0', 'EB'];
    let codigo;
    let intentos = 0;

    do {
      const letra = prefijos[Math.floor(Math.random() * prefijos.length)];
      const numero = String(Math.floor(Math.random() * 100)).padStart(2, '0');
      codigo = letra + numero;
      intentos++;
      if (intentos > 40000) {
        this.codigosGenerados.clear();
      }
    } while (this.codigosGenerados.has(codigo));

    this.codigosGenerados.add(codigo);
    return codigo;
  }

  construirFila(indice) {
    const esCredito = this.creditos.length > 0 && Math.random() < 0.5;
    const tipoAtencionAleatoria =
      this.tiposAtencion[Math.floor(Math.random() * this.tiposAtencion.length)];
    const MONTO_INICIAL = Number((Math.random() * 1500 + 50).toFixed(2));

    let filaBase;

    if (esCredito) {
      const cred = this.creditos.at(this.idxCredito % this.creditos.length);
      this.idxCredito++;

      filaBase = {
        RUC_EMISOR: cred.ruc_emisor,
        RAZON_SOCIAL: limpiarTextoXml(cred.razon_social),
        TIPO_COMPROBANTE: 'FACTURA',
        SUBSINIESTRO: cred.subsiniestro,
        NUMERO_SINIESTRO: cred.numero_siniestro,
        TIPO_DOCUMENTO_LESIONADO: cred.tipo_documento_lesionado,
        DOCUMENTO_LESIONADO: cred.documento_lesionado,
        NOMBRE_APELLIDO_LESIONADO: limpiarTextoXml(cred.nombre_apellido_lesionado),
        TIPO_PAGO: 'CREDITO',
        CARTA_GARANTIA: cred.carta_garantia,
      };
    } else {
      const reemb = this.reembolsos.at(this.idxReembolso % this.reembolsos.length);
      this.idxReembolso++;
      const ipressAleatoria =
        this.ipress[Math.floor(Math.random() * this.ipress.length)];

      filaBase = {
        RUC_EMISOR: ipressAleatoria.ruc_emisor,
        RAZON_SOCIAL: ipressAleatoria.razon_social,
        TIPO_COMPROBANTE: Math.random() < 0.5 ? 'FACTURA' : 'BOLETA',
        SUBSINIESTRO: reemb.subsiniestro,
        NUMERO_SINIESTRO: reemb.numero_siniestro,
        TIPO_DOCUMENTO_LESIONADO: reemb.tipo_documento_lesionado,
        DOCUMENTO_LESIONADO: reemb.documento_lesionado,
        NOMBRE_APELLIDO_LESIONADO: reemb.nombre_apellido_lesionado,
        TIPO_PAGO: 'REEMBOLSO',
        CARTA_GARANTIA: '',
      };
    }

    return {
      ...filaBase,
      SERIE: this.generarCodigoUnico(filaBase.TIPO_COMPROBANTE),
      NUMERO: String(indice).padStart(4, '0'),
      FECHA_EMISION: '2025-09-10',
      FECHA_RECEPCION: '2025-09-10',
      TIPO_ATENCION: tipoAtencionAleatoria,
      MONTO_INICIAL,

      // ♻️ GRUPO - SI TIENE VALOR ALGUNO, LOS DEMAS TAMBIEN
      SERIE_FINAL: '',
      NUMERO_FINAL: '',
      MONTO_FINAL: '',

      // ♻️ GRUPO OBSERVACION - DETALLE
      MONTO_OBSERVADO: '',
      COD_OBSERVACION: '',
      DESC_OBSERVACION: '',

      // ♻️ NOTA DE CREDITO Y DIAGNOSTICO
      SERIE_NC: '',
      NUMERO_NC: '',
      MONTO_NC: '',
      CIE10: '',
    };
  }
}

module.exports = { GeneradorFilas };