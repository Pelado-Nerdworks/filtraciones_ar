/**
 * Short headline per published record.
 *
 * Why this file exists: the panel's `exposedSummary` is the full approved
 * paragraph — several sentences of context, which is exactly what the detail
 * page should carry, and exactly what a heading, a table cell or a `<title>`
 * should not. Rather than truncating a paragraph blindly (which cuts mid-clause
 * and can change what a sentence says), each record gets a headline written by
 * hand, next to the categories, under the same discipline:
 *
 *  - it says only what the approved summary and the cited sources already say.
 *    No figure, no attribution and no severity that is not in the record;
 *  - it is checked at build time by `lib/register.ts`: a record with no entry,
 *    an empty entry or one longer than {@link HEADLINE_MAX} fails the build. A
 *    new case has to be given a headline before it can appear;
 *  - the full paragraph is not thrown away. The detail page prints it verbatim
 *    under the heading, so the reader gets the whole approved text.
 *
 * Figures stay out on purpose. `peopleAffected` is `null` for every record, so
 * a headline stating a count would be the one number on the page with nothing
 * behind it in the data.
 */

/** Longest a headline may be, in characters. Fits a heading and a `<title>`. */
export const HEADLINE_MAX = 90;

export const HEADLINES: Readonly<Record<string, string>> = {
  // Prisma told the press it had an unauthorized access and that data of some
  // cards was compromised. The heading says that and no more: the figure near
  // a million cards comes from financial-system sources, not from the company,
  // and a card is not a person.
  'prisma-medios-de-pago-2026-12-30':
    'Prisma reconoció un acceso no autorizado que comprometió datos de tarjetas',

  // The hospital denied the theft, so the denial is the heading: it is the
  // only statement on the record from the organization itself. The offer and
  // the sample a researcher reviewed are in the summary, and the ficha opens
  // with the notice.
  'hospital-espanol-de-mendoza-2026-12-21':
    'El Hospital Español niega la sustracción de datos de pacientes ofrecidos',

  // Despegar itself notified its customers: an unauthorized access to contact
  // data. It said no financial data was compromised, so the heading claims no
  // more than contact data either.
  'despegar-2026-12-16': 'Despegar notifica a clientes un acceso no autorizado a datos de contacto',

  // A ransomware group listed the bank and a forum offer described the fields;
  // the bank neither confirmed nor denied it and no sample was published. The
  // heading says there is an alert about a presumed leak, which is what the
  // reports say, and the row of figures stays out of it.
  'banco-san-juan-2026-12-04':
    'Alerta por una presunta filtración de datos de clientes del Banco San Juan',

  // What the sources describe is a published base, not a confirmed breach: the
  // company said nothing. The heading says a presumed base was published, with
  // no figure and no claim about where it came from.
  'telmex-argentina-2026-12-04':
    'Publican una supuesta base de deudores y nóminas atribuida a Telmex',

  // The verifiable fact is the raid itself, ordered by the federal court: the
  // case is about the presumed sale of client information. The heading carries
  // the raid and the word "presunta", because nothing about the data was
  // confirmed and the employee involved is not charged, nor named here.
  'banco-de-la-nacion-argentina-sucursal-catamarca-2026-12-02':
    'Allanaron una sucursal del Banco Nación por la presunta venta de datos de clientes',

  // Two complaints cross here, the province denies an external intrusion and a
  // federal prosecutor is investigating. The heading says an investigation is
  // under way about a presumed theft, which is the one thing nobody disputes.
  'gobierno-del-chaco-ecom-chaco-2026-11-11':
    'Investigan en Chaco la presunta sustracción de datos estatales y sanitarios',

  // The prosecution confirmed the accesses and the pre-trial detention, but no
  // university confirmed an exposure of its own base, so the heading is about
  // the court decision. It names neither the accused nor any victim.
  'universidad-nacional-de-cordoba-y-universidad-tecnologica-nacional-2026-10-15':
    'Dictan prisión preventiva por acceder a cuentas de estudiantes de Córdoba',

  // The province's own statement: it reported the leak to the courts, and what
  // was extracted includes payslips of members of the Executive. The possible
  // access by a state employee is in the summary; the heading stays with what
  // was exposed.
  'gobierno-de-rio-negro-2026-06-24':
    'Filtración de recibos de sueldo de integrantes del Ejecutivo de Río Negro',

  // Chequeado found the files reachable from the organization's own search
  // page: that is the fact the heading has to carry.
  'pami-inssjp-2026-05-21': 'Historias clínicas y copias de DNI de afiliados, visibles en el sitio de PAMI',

  // A forum announcement, conditional and unanswered: the heading says the
  // leak "incluiría" those organizations, in the conditional the announcement
  // itself uses, because no sample was verified and no agency replied.
  'arca-anses-y-otros-organismos-2026-05-06':
    'Anuncian en un foro una megafiltración que incluiría a ARCA y ANSES',

  // The Court says a repository with information about the people who work in
  // the judiciary was leaked, and its update denies that credentials or
  // sensitive data were reached. The heading carries the repository and
  // nothing the Court did not confirm.
  'suprema-corte-de-justicia-de-buenos-aires-2026-04-02':
    'Filtran un repositorio con información de integrantes del Poder Judicial bonaerense',

  // OSEP confirmed the theft of "datos filiatorios" after denying it first.
  'osep-mendoza-2026-04-05': 'Datos filiatorios de afiliados robados en un ciberataque a OSEP',

  // The IOMA statement speaks of the affiliation rolls and denies that
  // sensitive personal data was breached, so the heading says neither more.
  'ioma-2026-03-30': 'Padrones de afiliación comprometidos en un ataque informático',

  // The force denies the theft and only admits that one institutional mail
  // account was compromised. The heading carries the denial, which is the one
  // statement the organization made.
  'fuerza-aerea-argentina-2026-02-09':
    'La Fuerza Aérea niega la sustracción de datos tras una alerta de filtración',

  // The company admits an intrusion but denies that any file left its servers,
  // and that nuance is the whole case. The heading carries the denial, not the
  // claim; who denies and what the owner admitted is in the summary.
  'work-management-2025-12-18':
    'Desmienten que la megafiltración saliera de los servidores de Work Management',

  // The press describes documents on sale with personal data of the ministry's
  // records. Nobody confirmed the origin, so the heading stays with the offer.
  'ministerio-de-educacion-de-la-nacion-2025-07-21':
    'Ponen a la venta documentos del Ministerio de Educación con datos personales',

  // The force's communiqué is about administrative employment records of its
  // own staff, and says sensitive data was not compromised. The heading names
  // the attack and those records, and nothing beyond them.
  'policia-de-cordoba-2025-07-17': 'Ciberataque a la Policía de Córdoba: acceso a registros laborales del personal',

  // An offer in a forum that the college did not answer: the heading says the
  // data is being offered, which is what the sources state.
  'colegio-de-medicos-de-santiago-del-estero-2025-07-14':
    'Ofrecen a la venta datos del Colegio de Médicos de Santiago del Estero',

  // The accounts were attacked, not the official database: the government said
  // so and the heading keeps that distinction.
  'mi-argentina-gobierno-nacional-2025-06-27':
    'Datos personales en circulación tras el hackeo de cuentas de usuarios',

  // The Army filed a complaint after an anonymous e-mail; no exposure was
  // confirmed, so the heading states the investigation and leaves the claimed
  // record count out.
  'ejercito-argentino-2025-05-08':
    'Investigan una presunta exposición de datos de personal del Ejército',

  // The lot on sale is attributed to a software provider, and neither the
  // company nor the health centres confirmed it. The heading names the offer
  // and the provider's trade, not the number of studies.
  'informe-medico-2025-04-04':
    'Ofrecen a la venta estudios médicos de un proveedor de software de salud',

  // Third parties reviewed clinical records in the dump that followed the
  // cyber-attack on the hospital; the attack itself is not in dispute.
  'hospital-el-cruce-2025-01-17':
    'Aparecen a la venta documentos de pacientes tras el ciberataque al hospital El Cruce',

  // The company denies the leak the ransomware group claims. The heading
  // carries the denial and names who claims it.
  'ocasa-2024-07-26': 'Ocasa niega una filtración de datos sensibles reclamada por Akira',

  // The municipality acknowledged the publication of a backup after the attack
  // and denied that neighbours' cards or passwords were exposed. The heading
  // carries what the municipality acknowledged.
  'municipalidad-de-santa-rosa-2024-06-20':
    'Santa Rosa reconoce la publicación de un respaldo tras un ciberataque',

  // The UFECI opened a preliminary investigation after the ANSV complaint
  // about a lot of driving-licence data being sold; the authenticity of the
  // base was still being verified, hence "investigan".
  'ansv-dnrpa-2024-04-16': 'Investigan la venta de datos de licencias de conducir extraídos de la DNRPA',

  // Akira listed Telecentro claiming operational and HR records; the company
  // made no public statement. The heading keeps the claim attributed and
  // leaves figures out.
  'telecentro-2024-03-06': 'Akira reclama datos operativos y de empleados de Telecentro',

  // The court's own communiqué says the access was limited to one lawyer's
  // account in the SERCONEX case-consultation system, that the account was
  // blocked and that the internal network's data was not compromised. The
  // heading stays at that account and claims no exposure beyond it.
  'poder-judicial-del-chubut-2024-02-04': 'Acceso no autorizado a una cuenta del sistema de expedientes del Chubut',

  // The court says the access reached one official's personal file and that
  // the case-management system and its credentials were not exposed. The
  // heading stays at that file.
  'poder-judicial-de-cordoba-2024-01-23':
    'Acceso a la ficha personal de una funcionaria del Poder Judicial de Córdoba',

  // What was hacked is the press mailbox and the messaging line, through a
  // contracted provider; the ministry says its own database was not reached,
  // so the heading names the mailbox and the line and not the database.
  'ministerio-de-las-mujeres-generos-y-diversidad-2023-08-12':
    'Hackean el correo y la línea de mensajes del Ministerio de las Mujeres',

  // The CNV confirmed the Medusa ransomware and the publication of files with
  // personal information of its staff and work material. The ransom figure and
  // the document count stay out: the heading carries no numbers.
  'cnv-comision-nacional-de-valores-2023-06-07':
    'Ransomware Medusa: publican archivos de la CNV con información personal y de trabajo',

  // The official communiqué acknowledges the unauthorized access to the
  // hospital's register of health users, and the local press reports that the
  // patients' medical histories were put up for sale. The record count stays
  // out, as every headline here.
  'hospital-castro-rendon-2023-06-07': 'Fuga de historias clínicas de pacientes del hospital Castro Rendón',

  // The Corte de Justicia says the leak happened in an external platform it
  // had contracted, not in its own systems, and the local press lists the
  // staff data that circulated. The heading keeps both halves.
  'poder-judicial-de-san-juan-2023-01-03': 'Datos de personal del Poder Judicial filtrados desde una plataforma externa',

  // The airline admitted the two leaks to the press: technical documentation
  // of its own and customer e-mail addresses. The record count stays out.
  'aerolineas-argentinas-2022-10-20':
    'Documentación técnica y correos de clientes de Aerolíneas, filtrados',

  // The court confirmed the intrusion into one of its web servers and the
  // password change that followed. "Intrusión" is its own word for it.
  'poder-judicial-de-santa-cruz-2022-09-23': 'Intrusión a un servidor del Poder Judicial de Santa Cruz',

  // The court's communiqué is about data of the Mesa de Entradas Virtual
  // offered for sale; the press details whose data it is. The heading names
  // the people and the sale, without the record count.
  'suprema-corte-de-justicia-de-buenos-aires-2022-07-21':
    'Datos de jueces y empleados de la Suprema Corte bonaerense a la venta',

  // The hospital acknowledged the hack of its servers, and the lot offered
  // covers both patients and staff. No figure, as everywhere here.
  'hospital-garrahan-2022-07-14': 'Filtración de datos de pacientes y personal del hospital Garrahan',

  // The UFECI filing is about patient information, medical histories included.
  'osde-2022-06-27': 'Historias clínicas de pacientes publicadas tras el ataque de LockBit',

  // RENAPER's own complaint: credentials granted to the Ministry of Health
  // were misused, and the images are DNI photos and numbers. The organization
  // denies a new breach of its database, so the heading does not say one.
  'renaper-2021-10-12': 'Fotos y números de DNI filtrados con claves del Ministerio de Salud',

  // The AAIP resolution is the record here: a sanction for holding personal
  // data without the required security conditions. The ministry's denial that
  // the base held COVID-19 patients is in the summary, not in the heading.
  'ministerio-de-salud-de-san-juan-2020-07-28':
    'Sanción al Ministerio de Salud de San Juan por exponer datos personales',

  // "La Gorra Leaks" closed with an AAIP reprimand, which is what the heading
  // carries. The volume of published files stays in the summary.
  'policia-federal-argentina-2019-08-12': 'La AAIP apercibió a la Policía Federal por la filtración de datos',

  // Veraz acknowledged the vulnerability in an internal portal and denied that
  // its credit database was breached. The heading says what it admitted: the
  // exposure reached the complaints handled at the public service desk.
  'organizacion-veraz-equifax-2017-09-13': 'Veraz reconoció una vulnerabilidad que expuso datos de reclamos',
};
