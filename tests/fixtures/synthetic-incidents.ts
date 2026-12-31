/**
 * SYNTHETIC FIXTURES — NOT REAL CASES, AND NOT PART OF THE SITE.
 *
 * Every organization, date, figure and description below is invented to exercise
 * the interface. Organizations are generic descriptions on purpose: no real
 * entity is named, and nothing here is a claim about anybody.
 *
 * These records used to be the dataset of the site. They now live under
 * `tests/` and nothing in `src/` may import them: the published register is
 * `src/data/public-register.json`, exported from the reviewed incidents of the
 * private panel. A test checks that this file is imported by tests only.
 *
 * Rules kept while writing them:
 *  - No leaked data, no samples, no links to stolen material.
 *  - `risk` always matches `deriveRisk(dataCategories)` (checked by tests).
 *  - `id` is unique; it is the unit of counting across the whole site.
 *  - A couple of organizations repeat, so repeat-counting is exercised.
 *  - Every risk level and every verification state appears at least once.
 */

import type { Incident, IncidentKind } from '../../src/types/incident.ts';

/**
 * The fixtures as written, without a headline. A published record carries the
 * headline the panel approved; for fixtures the short summary doubles as the
 * headline, which is added below.
 *
 * `kind` may be left out: almost every fixture is an exposure, so omitting it
 * means `'exposure'` and only the interruptions have to say so.
 */
type Record = Omit<Incident, 'headline' | 'kind'> & {
  readonly kind?: IncidentKind;
};

const RECORDS: readonly Record[] = [
  // ---------------------------------------------------------------- 2023
  {
    id: 'ej-2023-01-municipio-costero',
    date: '2023-02-14',
    organization: 'Municipio costero (ejemplo)',
    sector: 'gobierno',
    exposedSummary: 'Padrón de empleados con CUIL y domicilio',
    dataCategories: ['tax-id', 'address'],
    risk: 'r3',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Aviso público del organismo (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2023-01-municipio-costero',
        publishedOn: '2023-02-14',
      },
    ],
    peopleAffected: 1800,
    synthetic: true,
  },
  {
    id: 'ej-2023-02-club-deportivo',
    date: '2023-03-30',
    organization: 'Club deportivo (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Correos de socios',
    dataCategories: ['email'],
    risk: 'r1',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Comunicado a socios (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2023-02-club-deportivo',
        publishedOn: '2023-03-30',
      },
    ],
    peopleAffected: 9400,
    synthetic: true,
  },
  {
    id: 'ej-2023-03-plataforma-turnos',
    date: '2023-05-22',
    organization: 'Plataforma de turnos (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Correos y teléfonos de usuarios',
    dataCategories: ['email', 'phone'],
    risk: 'r2',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Revisión propia del aviso técnico (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2023-03-plataforma-turnos',
        publishedOn: '2023-05-22',
      },
    ],
    peopleAffected: 52000,
    synthetic: true,
  },
  {
    id: 'ej-2023-04-obra-social-provincial',
    date: '2023-07-11',
    organization: 'Obra social provincial (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Afiliaciones y diagnósticos',
    dataCategories: ['health', 'national-id'],
    risk: 'r4',
    verification: 'reported',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Reporte recibido, sin confirmar (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2023-04-obra-social-provincial',
        publishedOn: '2023-07-11',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2023-05-comercio-electronico',
    date: '2023-09-05',
    organization: 'Comercio electrónico (ejemplo)',
    sector: 'comercio',
    exposedSummary: 'Direcciones de envío',
    dataCategories: ['address'],
    risk: 'r2',
    verification: 'unconfirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Mención en un foro, sin respuesta de la empresa (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2023-05-comercio-electronico',
        publishedOn: '2023-09-05',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2023-06-cooperativa-servicios',
    date: '2023-11-19',
    organization: 'Cooperativa de servicios (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Nombre, DNI y número de socio',
    dataCategories: ['national-id'],
    risk: 'r3',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Comunicado de la cooperativa (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2023-06-cooperativa-servicios',
        publishedOn: '2023-11-19',
      },
    ],
    peopleAffected: 23500,
    synthetic: true,
  },

  // ---------------------------------------------------------------- 2024
  {
    id: 'ej-2024-01-banco-regional',
    date: '2024-01-26',
    organization: 'Banco regional (ejemplo)',
    sector: 'finanzas',
    exposedSummary: 'CBU y alias de cuentas',
    dataCategories: ['bank-account'],
    risk: 'r3',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Notificación a clientes (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-01-banco-regional',
        publishedOn: '2024-01-26',
      },
    ],
    peopleAffected: 41000,
    synthetic: true,
  },
  {
    id: 'ej-2024-02-cadena-farmacias',
    date: '2024-03-08',
    organization: 'Cadena de farmacias (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Nombre, DNI y recetas de clientes',
    dataCategories: ['health', 'national-id'],
    risk: 'r4',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Comunicado de la cadena (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-02-cadena-farmacias',
        publishedOn: '2024-03-08',
      },
    ],
    peopleAffected: 310000,
    synthetic: true,
  },
  {
    id: 'ej-2024-03-universidad-nacional',
    date: '2024-04-17',
    organization: 'Universidad nacional (ejemplo)',
    sector: 'educacion',
    exposedSummary: 'Legajos de estudiantes con CUIL',
    dataCategories: ['tax-id'],
    risk: 'r3',
    verification: 'in-review',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Consulta enviada a la institución (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-03-universidad-nacional',
        publishedOn: '2024-04-17',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2024-04-plataforma-turnos',
    date: '2024-06-02',
    organization: 'Plataforma de turnos (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Contraseñas con hash débil',
    dataCategories: ['password', 'email'],
    risk: 'r3',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Segundo caso de la misma plataforma (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-04-plataforma-turnos',
        publishedOn: '2024-06-02',
      },
    ],
    peopleAffected: 68000,
    synthetic: true,
  },
  {
    id: 'ej-2024-05-prestadora-salud',
    date: '2024-07-24',
    organization: 'Prestadora de salud privada (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Historias clínicas',
    dataCategories: ['health'],
    risk: 'r4',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Aviso de la prestadora (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-05-prestadora-salud',
        publishedOn: '2024-07-24',
      },
    ],
    peopleAffected: 120000,
    synthetic: true,
  },
  {
    id: 'ej-2024-06-tienda-indumentaria',
    date: '2024-09-13',
    organization: 'Tienda de indumentaria (ejemplo)',
    sector: 'comercio',
    exposedSummary: 'Correos de la lista de novedades',
    dataCategories: ['email'],
    risk: 'r1',
    verification: 'denied',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'La empresa desmintió el caso (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-06-tienda-indumentaria',
        publishedOn: '2024-09-13',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2024-07-municipio-bonaerense',
    date: '2024-10-31',
    organization: 'Municipio bonaerense (ejemplo)',
    sector: 'gobierno',
    exposedSummary: 'Liquidación de haberes con CUIL',
    dataCategories: ['tax-id'],
    risk: 'r3',
    verification: 'reported',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Reporte recibido (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-07-municipio-bonaerense',
        publishedOn: '2024-10-31',
      },
    ],
    peopleAffected: 2600,
    synthetic: true,
  },
  {
    id: 'ej-2024-08-proveedor-software',
    date: '2024-12-16',
    organization: 'Proveedor de software (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Credenciales de clientes corporativos',
    dataCategories: ['password'],
    risk: 'r3',
    verification: 'in-review',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Consulta enviada al proveedor (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2024-08-proveedor-software',
        publishedOn: '2024-12-16',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },

  // ---------------------------------------------------------------- 2025
  {
    id: 'ej-2025-01-aseguradora',
    date: '2025-01-20',
    organization: 'Aseguradora (ejemplo)',
    sector: 'finanzas',
    exposedSummary: 'Pólizas con DNI y domicilio',
    dataCategories: ['national-id', 'address'],
    risk: 'r3',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Comunicado de la aseguradora (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-01-aseguradora',
        publishedOn: '2025-01-20',
      },
    ],
    peopleAffected: 77000,
    synthetic: true,
  },
  {
    id: 'ej-2025-02-hospital-municipal',
    date: '2025-02-27',
    organization: 'Hospital municipal (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Turnos y estudios de pacientes',
    dataCategories: ['health'],
    risk: 'r4',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Revisión propia (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-02-hospital-municipal',
        publishedOn: '2025-02-27',
      },
    ],
    peopleAffected: 48000,
    synthetic: true,
  },
  {
    id: 'ej-2025-03-billetera-virtual',
    date: '2025-03-19',
    organization: 'Billetera virtual (ejemplo)',
    sector: 'finanzas',
    exposedSummary: 'Datos de tarjetas de pago',
    dataCategories: ['payment-card'],
    risk: 'r4',
    verification: 'in-review',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Consulta enviada a la empresa (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-03-billetera-virtual',
        publishedOn: '2025-03-19',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2025-04-registro-provincial',
    date: '2025-04-30',
    organization: 'Registro provincial (ejemplo)',
    sector: 'gobierno',
    exposedSummary: 'Trámites con DNI',
    dataCategories: ['national-id'],
    risk: 'r3',
    verification: 'reported',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Reporte recibido (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-04-registro-provincial',
        publishedOn: '2025-04-30',
      },
    ],
    peopleAffected: 215000,
    synthetic: true,
  },
  {
    id: 'ej-2025-05-escuela-tecnica',
    date: '2025-06-11',
    organization: 'Escuela técnica (ejemplo)',
    sector: 'educacion',
    exposedSummary: 'Contactos de familias',
    dataCategories: ['phone', 'email'],
    risk: 'r2',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Aviso de la escuela (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-05-escuela-tecnica',
        publishedOn: '2025-06-11',
      },
    ],
    peopleAffected: 1200,
    synthetic: true,
  },
  {
    id: 'ej-2025-06-cadena-farmacias',
    date: '2025-07-08',
    organization: 'Cadena de farmacias (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Recetas digitales',
    dataCategories: ['health'],
    risk: 'r4',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Segundo caso de la misma cadena (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-06-cadena-farmacias',
        publishedOn: '2025-07-08',
      },
    ],
    peopleAffected: 95000,
    synthetic: true,
  },
  {
    id: 'ej-2025-07-marketplace',
    date: '2025-08-26',
    organization: 'Marketplace local (ejemplo)',
    sector: 'comercio',
    exposedSummary: 'Perfiles de vendedores',
    dataCategories: ['profile', 'email'],
    risk: 'r2',
    verification: 'unconfirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Sin respuesta de la plataforma (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-07-marketplace',
        publishedOn: '2025-08-26',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2025-08-isp-regional',
    date: '2025-09-30',
    organization: 'Proveedor de internet (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Abonados con DNI y domicilio',
    dataCategories: ['national-id', 'address'],
    risk: 'r3',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Notificación a abonados (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-08-isp-regional',
        publishedOn: '2025-09-30',
      },
    ],
    peopleAffected: 134000,
    synthetic: true,
  },
  {
    id: 'ej-2025-09-mutual',
    date: '2025-11-12',
    organization: 'Mutual (ejemplo)',
    sector: 'finanzas',
    exposedSummary: 'CBU de asociados',
    dataCategories: ['bank-account'],
    risk: 'r3',
    verification: 'reported',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Reporte recibido (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-09-mutual',
        publishedOn: '2025-11-12',
      },
    ],
    peopleAffected: 18000,
    synthetic: true,
  },
  {
    id: 'ej-2025-10-app-delivery',
    date: '2025-12-04',
    organization: 'App de delivery (ejemplo)',
    sector: 'comercio',
    exposedSummary: 'Direcciones de entrega',
    dataCategories: ['address', 'phone'],
    risk: 'r2',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Comunicado de la app (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2025-10-app-delivery',
        publishedOn: '2025-12-04',
      },
    ],
    peopleAffected: 260000,
    synthetic: true,
  },

  // ---------------------------------------------------------------- 2026
  {
    id: 'ej-2026-01-caja-profesional',
    date: '2026-01-15',
    organization: 'Caja profesional (ejemplo)',
    sector: 'finanzas',
    exposedSummary: 'Aportes con CUIT',
    dataCategories: ['tax-id'],
    risk: 'r3',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Aviso de la caja (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-01-caja-profesional',
        publishedOn: '2026-01-15',
      },
    ],
    peopleAffected: 32000,
    synthetic: true,
  },
  {
    id: 'ej-2026-02-laboratorio-analisis',
    date: '2026-02-23',
    organization: 'Laboratorio de análisis (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Resultados de estudios',
    dataCategories: ['health'],
    risk: 'r4',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Revisión propia (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-02-laboratorio-analisis',
        publishedOn: '2026-02-23',
      },
    ],
    peopleAffected: 71000,
    synthetic: true,
  },
  {
    id: 'ej-2026-03-municipio-bonaerense',
    date: '2026-03-17',
    organization: 'Municipio bonaerense (ejemplo)',
    sector: 'gobierno',
    exposedSummary: 'Padrón de empleados con CUIL',
    dataCategories: ['tax-id'],
    risk: 'r3',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Segundo caso del mismo municipio (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-03-municipio-bonaerense',
        publishedOn: '2026-03-17',
      },
    ],
    peopleAffected: 3100,
    synthetic: true,
  },
  {
    id: 'ej-2026-04-plataforma-educativa',
    date: '2026-04-28',
    organization: 'Plataforma educativa (ejemplo)',
    sector: 'educacion',
    exposedSummary: 'Usuarios y contraseñas',
    dataCategories: ['password', 'email'],
    risk: 'r3',
    verification: 'in-review',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Consulta enviada (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-04-plataforma-educativa',
        publishedOn: '2026-04-28',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2026-05-transporte-urbano',
    date: '2026-05-19',
    organization: 'Empresa de transporte urbano (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Tarjetas de transporte asociadas a DNI',
    dataCategories: ['national-id'],
    risk: 'r3',
    verification: 'reported',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Reporte recibido (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-05-transporte-urbano',
        publishedOn: '2026-05-19',
      },
    ],
    peopleAffected: 410000,
    synthetic: true,
  },
  {
    id: 'ej-2026-06-club-barrial',
    date: '2026-06-24',
    organization: 'Club barrial (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Correos de la lista de socios',
    dataCategories: ['email'],
    risk: 'r1',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Aviso del club (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-06-club-barrial',
        publishedOn: '2026-06-24',
      },
    ],
    peopleAffected: 2400,
    synthetic: true,
  },
  {
    id: 'ej-2026-07-prepaga',
    date: '2026-07-30',
    organization: 'Empresa de medicina prepaga (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Afiliaciones y diagnósticos',
    dataCategories: ['health', 'national-id'],
    risk: 'r4',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Comunicado de la prepaga (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-07-prepaga',
        publishedOn: '2026-07-30',
      },
    ],
    peopleAffected: 540000,
    synthetic: true,
  },
  {
    id: 'ej-2026-08-consultora-rrhh',
    date: '2026-08-21',
    organization: 'Consultora de recursos humanos (ejemplo)',
    sector: 'servicios',
    exposedSummary: 'Currículums con DNI y teléfono',
    dataCategories: ['national-id', 'phone'],
    risk: 'r3',
    verification: 'unconfirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Sin respuesta de la consultora (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-08-consultora-rrhh',
        publishedOn: '2026-08-21',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2026-09-fintech',
    date: '2026-09-29',
    organization: 'Fintech de préstamos (ejemplo)',
    sector: 'finanzas',
    exposedSummary: 'Solicitudes con CBU y recibos',
    dataCategories: ['bank-account', 'national-id'],
    risk: 'r3',
    verification: 'verified',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Notificación a usuarios (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-09-fintech',
        publishedOn: '2026-09-29',
      },
    ],
    peopleAffected: 86000,
    synthetic: true,
  },
  {
    id: 'ej-2026-10-cadena-supermercados',
    date: '2026-10-20',
    organization: 'Cadena de supermercados (ejemplo)',
    sector: 'comercio',
    exposedSummary: 'Programa de fidelidad con perfiles de compra',
    dataCategories: ['profile', 'email'],
    risk: 'r2',
    verification: 'denied',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'La cadena desmintió el caso (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-10-cadena-supermercados',
        publishedOn: '2026-10-20',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  {
    id: 'ej-2026-11-colegio-profesional',
    date: '2026-11-25',
    organization: 'Colegio profesional (ejemplo)',
    sector: 'educacion',
    exposedSummary: 'Matrículas con DNI',
    dataCategories: ['national-id'],
    risk: 'r3',
    verification: 'in-review',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Consulta enviada (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-11-colegio-profesional',
        publishedOn: '2026-11-25',
      },
    ],
    peopleAffected: 14000,
    synthetic: true,
  },
  {
    id: 'ej-2026-12-obra-social-provincial',
    date: '2026-12-21',
    organization: 'Obra social provincial (ejemplo)',
    sector: 'salud',
    exposedSummary: 'Historias clínicas y afiliaciones',
    dataCategories: ['health', 'national-id'],
    risk: 'r4',
    verification: 'in-review',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Consulta enviada al organismo (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-12-obra-social-provincial',
        publishedOn: '2026-12-21',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
  // Una interrupción: el servicio estuvo caído y la organización dijo que no se
  // vieron datos. Se publica igual, sin categorías y con el riesgo más bajo.
  {
    id: 'ej-2026-12-billetera-virtual',
    date: '2026-12-27',
    organization: 'Billetera virtual (ejemplo)',
    sector: 'finanzas',
    kind: 'disruption',
    exposedSummary: 'Servicio suspendido tras un acceso no autorizado',
    dataCategories: [],
    risk: 'r1',
    verification: 'org-confirmed',
    sources: [
      {
        outlet: 'Medio de ejemplo',
        title: 'Carta pública de la empresa (ejemplo)',
        url: 'https://medio.ejemplo.local/ej-2026-12-billetera-virtual',
        publishedOn: '2026-12-29',
      },
    ],
    peopleAffected: null,
    synthetic: true,
  },
];

/** Every fixture, with its summary doubling as the headline. */
export const SYNTHETIC_INCIDENTS: readonly Incident[] = RECORDS.map((record) => ({
  ...record,
  kind: record.kind ?? 'exposure',
  headline: record.exposedSummary,
}));
