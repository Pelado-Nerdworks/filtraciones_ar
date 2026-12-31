/**
 * Categories of exposed data, per published record.
 *
 * Why they live here and not in the snapshot: the private panel stores the
 * assessment as a risk level and a summary, and has no column for the list of
 * data categories. The categories are an editorial restatement of what the
 * approved summary and the cited sources already say, written for this site.
 *
 * Two rules keep that from becoming a second, looser source of truth:
 *
 * 1. the level the panel approved stays the authority. `data/incidents.ts`
 *    checks that `deriveRisk(categories)` equals the exported `risk` for every
 *    record and fails the build if it does not, so this file can only ever
 *    agree with the review;
 * 2. nothing is listed that the sources do not state. Where an organization
 *    denied that a kind of data was involved, it is not listed here, and the
 *    comment says so.
 *
 * A record with no entry fails the build too: a new case has to be assessed
 * here before it appears on the site.
 */

import type { DataCategory } from '../types/incident.ts';

export const DATA_CATEGORIES: Readonly<Record<string, readonly DataCategory[]>> = {
  // What the sources describe as compromised are e-commerce card credentials:
  // card numbers and their codes, of cards from several issuers. That is card
  // data and nothing else — the sources state that contactless, direct debits
  // and cards tokenized in MODO were not affected, and no document number,
  // address or account was named. Card data alone puts it at r4.
  'prisma-medios-de-pago-2026-12-30': ['payment-card'],

  // Despegar's notice names what was in the contact data of the profiles:
  // first name, surname, e-mail address and/or telephone number. Name and
  // surname have no category of their own; e-mail and phone carry it, and the
  // company states no financial data was compromised, so none is listed. r2.
  // The sample ReconX reviewed is described as identifying data, consultations,
  // diagnoses and prescriptions — clinical records. Health data alone puts it
  // at r4. The identifying data is mentioned without naming a single field, so
  // nothing else is listed. Nobody confirmed the origin of the file, which the
  // notice on the page says; what the sources describe does not change with it.
  'hospital-espanol-de-mendoza-2026-12-21': ['health'],

  'despegar-2026-12-16': ['email', 'phone'],

  // The forum offer described the columns: DNI, CUIT, address, telephone,
  // e-mail and customer attributes such as sex, marital status, branch and
  // economic activity. Those are the fields the reports name, and no sample was
  // published to check them, so the page says reported and nothing more. The
  // national id and the tax id are what put it at r3.
  'banco-san-juan-2026-12-04': ['national-id', 'tax-id', 'address', 'phone', 'email', 'profile'],

  // The sources name no field: what they describe is a base of debtors and a
  // staff payroll, that is, records about named people. Same reading as
  // policia-de-cordoba, so a profile and nothing else. r2.
  'telmex-argentina-2026-12-04': ['profile'],

  // Provisional, and the summary says so: the case speaks of confidential
  // information and personal data of customers with credit-card debt, without
  // naming a field. A debt balance describes a named customer's account, which
  // is why a bank account and a profile are listed and a payment card is not —
  // no source says card numbers travelled. r3.
  'banco-de-la-nacion-argentina-sucursal-catamarca-2026-12-02': ['bank-account', 'profile'],

  // The documentation in the file names the presumed extraction of data about
  // people vaccinated against COVID-19. A vaccination record is health data, so
  // r4 rests on that alone; the rest of the scope is exactly what the
  // investigation has not settled, so nothing else is listed.
  'gobierno-del-chaco-ecom-chaco-2026-11-11': ['health'],

  // The prosecution describes access to institutional mailboxes and to Drive
  // content, and the use of those accounts to recover personal passwords. TN
  // and Infobae name images of credit cards among the reachable material,
  // which is what puts it at r4; without that category it would be r3, and the
  // dossier says as much.
  'universidad-nacional-de-cordoba-y-universidad-tecnologica-nacional-2026-10-15': [
    'email',
    'profile',
    'password',
    'payment-card',
  ],

  // The province says payslips of members of the Executive were extracted from
  // reserved documentation in its own systems. A payslip describes a named
  // employee, which is a profile; the statement does not say that any document
  // number, CUIL or bank account travelled with it, so none is listed and the
  // payslips stay in the summary, where the statement put them. r2.
  'gobierno-de-rio-negro-2026-06-24': ['profile'],

  // Chequeado documents medical histories, diagnoses and copies of the DNI
  // reachable from the site itself. Health data puts it at r4 on its own.
  'pami-inssjp-2026-05-21': ['health', 'national-id'],

  // The announcement enumerates credentials, documents, telephones, e-mail
  // addresses and webmail conversations. No agency answered and no sample was
  // verified, which is what the notice on the page says: the categories
  // restate the claim, not a checked file. r3.
  'arca-anses-y-otros-organismos-2026-05-06': [
    'national-id',
    'tax-id',
    'password',
    'phone',
    'email',
  ],

  // The Court describes "un repositorio de información sobre integrantes de
  // este Poder Judicial" and never states the categories in positive terms.
  // Its update denies credentials ("no comprometió datos de usuarios o
  // contraseñas"), sensitive or accounting data "de ninguna clase" and any
  // data allowing identity impersonation, so none of those is listed. What
  // remains is a register of the people who work there: a profile, same
  // reading as policia-de-cordoba. r2. A separate case from the 2022 MEV
  // incident, which is published on its own record.
  'suprema-corte-de-justicia-de-buenos-aires-2026-04-02': ['profile'],

  // The IOMA statement describes an attack on the affiliation rolls and says
  // expressly that sensitive personal data was not breached. Health is
  // therefore *not* listed: the roll identifies affiliates, which is r3.
  'ioma-2026-03-30': ['national-id'],

  // OSEP speaks of "datos afiliatorios". Same reading as IOMA: the data
  // identifies the affiliate, and no diagnosis was reported.
  'osep-mendoza-2026-04-05': ['national-id'],

  // The force recognized only that one person's institutional mail account was
  // compromised — same reading as poder-judicial-de-cordoba-2024-01-23, where
  // an account describes its holder: a profile. The "accesos y credenciales"
  // of the claim are not listed, because the organization denied the theft. r2.
  'fuerza-aerea-argentina-2026-02-09': ['profile'],

  // The fields are the ones the forum claim enumerates and the press repeated
  // about the base attributed to the company. Both the company and ARCA deny
  // that anything left their servers and no third party reviewed the material,
  // so this list restates the claim and the ficha carries the denial. r3,
  // from the tax id.
  'work-management-2025-12-18': ['tax-id', 'address', 'email', 'phone', 'profile'],

  // The documents on offer are described with DNI, e-mail addresses,
  // telephones and addresses of the school records. Nobody confirmed the
  // origin; the fields are the ones the reports name. r3.
  'ministerio-de-educacion-de-la-nacion-2025-07-21': [
    'national-id',
    'email',
    'phone',
    'address',
  ],

  // The force's communiqué describes administrative employment records of the
  // police staff and states expressly that sensitive data was not
  // compromised. Employment records of a named person are a profile; health
  // is not listed, because the organization denied it. r2.
  'policia-de-cordoba-2025-07-17': ['profile'],

  // The offer describes personal, banking and professional information of the
  // members: a bank account tied to a named professional. No diagnosis and no
  // patient data is involved, so health stays out. r3.
  'colegio-de-medicos-de-santiago-del-estero-2025-07-14': ['bank-account', 'profile'],

  // The reports on the Mi Argentina accounts list DNI, domicile, postal code,
  // nationality and e-mail address.
  'mi-argentina-gobierno-nacional-2025-06-27': ['national-id', 'address', 'email'],

  // The Army filed a complaint on 8 May 2025 after an anonymous e-mail claimed
  // to hold personnel records. Press reports describe the offer as containing
  // identifying and administrative fields (DNI, domicile and service location);
  // no official confirmation exists, so the page carries the notice. r3 from
  // national-id.
  'ejercito-argentino-2025-05-08': ['national-id', 'address', 'profile'],

  // The lot on sale is described as medical studies — radiographies,
  // ultrasounds, tomographies and laboratory results. Health data alone puts
  // it at r4; no source names another field, and nobody confirmed the origin.
  'informe-medico-2025-04-04': ['health'],

  // Third parties reviewed real documents from the dump: clinical records and
  // legal correspondence. Health data puts it at r4 on its own; the legal
  // correspondence has no category of its own and stays in the summary.
  'hospital-el-cruce-2025-01-17': ['health'],

  // Birmingham Cyber Arms read the file index the group published and
  // described spreadsheets with passwords in clear text. The company denies
  // the leak, and the ficha carries the denial; the category restates what the
  // analysis of the index says, which is the only description on the record.
  // Nothing about clients or banks is listed beyond it. r3.
  'ocasa-2024-07-26': ['password'],

  // The municipality acknowledged the publication of documents from a backup
  // after the June 2024 ransomware attack, while denying that neighbours'
  // cards or passwords were included. Neither payment cards nor passwords are
  // listed. r3 reflects the disputed scope of identifying records reported in
  // the backup.
  'municipalidad-de-santa-rosa-2024-06-20': ['national-id', 'profile'],

  // The licence data reported by the ANSV and the specialised press: name,
  // photo, DNI and domicile. The summary also mentions blood group and donor
  // status, which would be health data — it is *not* listed, because the
  // approved level is r3 and health alone would force r4; the review did not
  // assess it as a health exposure and this file never overrules it:
  //   'health', // blood group / donor status, reported but not in the r3 assessment
  'ansv-dnrpa-2024-04-16': ['national-id', 'address'],

  // Akira listed Telecentro with operational, financial and human-resources
  // documents. Internal sources cited by Dark News acknowledged an attack on
  // servers holding HR records; no field-level detail or official confirmation
  // is on the record. Same reading as telmex-argentina and policia-de-cordoba:
  // a profile and nothing else. r2.
  'telecentro-2024-03-06': ['profile'],

  // The access was limited to one lawyer's account in the case-consultation
  // system SERCONEX: what it reaches is that person's own case activity, a
  // profile. The court says the internal network's data was not compromised,
  // so nothing from the case files is listed. r2.
  'poder-judicial-del-chubut-2024-02-04': ['profile'],

  // What was reached is the personal file of one official. The court says the
  // case-management system SAC and its credentials were not exposed, so no
  // password is listed: the file itself is a profile. r2.
  'poder-judicial-de-cordoba-2024-01-23': ['profile'],

  // The press mailbox and the contact base used by the messaging line, both
  // held at a contracted provider. The ministry states its own database was
  // not reached, so nothing beyond contact data is listed. Phone puts it
  // at r2.
  'ministerio-de-las-mujeres-generos-y-diversidad-2023-08-12': ['email', 'phone'],

  // The CNV communiqué speaks of personal information of its staff and work
  // files. The press and security analyses of the published set report
  // plain-text files with credentials of the body itself, which is what the
  // password category stands on. No DNI or financial data was stated. r3.
  'cnv-comision-nacional-de-valores-2023-06-07': ['password'],

  // The hospital's own communiqué acknowledges the unauthorized access to its
  // register of health users, and the local press reports the patients'
  // medical histories on sale. Health data puts it at r4 on its own.
  'hospital-castro-rendon-2023-06-07': ['health'],

  // The communiqué of the Corte de Justicia says expressly that the DNI of the
  // employees were *not* among the leaked data, so 'national-id' is not
  // listed. The local press lists name, surname, domicile and e-mail address:
  // the two that carry a category are domicile and e-mail. r2.
  'poder-judicial-de-san-juan-2023-01-03': ['address', 'email'],

  // The published set has FTP server logs with plain-text credentials and, in
  // the second lot, customer e-mail addresses. The airline says no
  // confidential data was breached, so nothing else is listed. r3.
  'aerolineas-argentinas-2022-10-20': ['password', 'email'],

  // The court changed the passwords of the OWNCLOUD users, and the access on
  // offer was to the shared server of the judicial offices: credentials and
  // the internal users behind them. r3.
  'poder-judicial-de-santa-cruz-2022-09-23': ['password', 'profile'],

  // The lot taken from the Mesa de Entradas Virtual is reported as name, DNI,
  // e-mail address, keys, IP and browser of judges, officials and employees:
  // identity, credentials, contact and the session trail that profiles them.
  // r3.
  'suprema-corte-de-justicia-de-buenos-aires-2022-07-21': [
    'national-id',
    'password',
    'email',
    'profile',
  ],

  // The lot offered covers patients and their guardians — medical conditions
  // included — and the staff files. Health data settles r4 on its own, which
  // is the level the review approved.
  'hospital-garrahan-2022-07-14': ['health'],

  // The UFECI filing is about patient information, medical histories included.
  'osde-2022-06-27': ['health'],

  // Images of DNI applications, and in the 2024 republication photos together
  // with DNI and passport numbers: identity documents, not health data. r3.
  'renaper-2021-10-12': ['national-id'],

  // The AAIP resolution lists what the Andes Salud base held: full name, DNI,
  // CUIL, gender, date of birth, photo, telephone and e-mail address. The
  // ministry denied that it held COVID-19 patients, so no health data is
  // listed; DNI and CUIL set r3.
  'ministerio-de-salud-de-san-juan-2020-07-28': [
    'national-id',
    'tax-id',
    'profile',
    'phone',
    'email',
  ],

  // The published files are service records, wiretaps, investigation material
  // and the personal data of officers and their families: what identifies and
  // describes a person on the force, with contact data among it. No document
  // number was stated as part of the lot. r2.
  'policia-federal-argentina-2019-08-12': ['profile', 'phone'],

  // The exposed records are the complaints handled at the public service desk,
  // with personal data and DNI in plain text, plus employee data. Veraz denies
  // that the credit database was breached, so no financial category is
  // listed. r3.
  'organizacion-veraz-equifax-2017-09-13': ['national-id', 'profile'],
};
