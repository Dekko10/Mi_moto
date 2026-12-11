(() => {
  const STORAGE_KEY = 'mi_moto_garage_v1';
  const THEME_KEY = 'mi_moto_theme';

  const MAINT_CATEGORIES = {
    general: 'Mantenimiento General',
    aceite: 'Aceite de motor',
    filtro_aceite: 'Filtro de aceite',
    filtro_aire: 'Filtro de aire',
    arrastre: 'Kit de arrastre / Cadena',
    frenos: 'Frenos / Pastillas',
    llantas: 'Llantas / Presión',
    bujia: 'Bujía / Encendido',
    refrigerante: 'Refrigerante',
    electrico: 'Eléctrico / Batería',
    otro: 'Otro'
  };

  function getDefaultGeneralTasks(bike) {
    const specs = bike?.specsRapidas || {};
    const oilSpec = specs.aceite_motor ? ` (${specs.aceite_motor})` : '';
    const tireSpec = (specs.presion_delantera || specs.presion_trasera)
      ? ` (${specs.presion_delantera || '-'} / ${specs.presion_trasera || '-'})`
      : '';
    const chainSpec = specs.holgura_cadena ? ` (${specs.holgura_cadena})` : '';
    const oilKm = Number(bike?.oilIntervalKm) || 3000;

    return [
      { id: 'aceite', category: 'aceite', label: `Cambio de aceite de motor${oilSpec}`, intervalKm: oilKm, defaultChecked: true },
      { id: 'filtro_aceite', category: 'filtro_aceite', label: 'Cambio de filtro de aceite', intervalKm: 5000, defaultChecked: true },
      { id: 'presion_llantas', category: 'llantas', label: `Calibración presión de llantas${tireSpec}`, intervalKm: 1000, defaultChecked: true },
      { id: 'cadena', category: 'arrastre', label: `Limpieza, lubricación y holgura de cadena${chainSpec}`, intervalKm: 500, defaultChecked: true },
      { id: 'frenos', category: 'frenos', label: 'Inspección de pastillas y líquido de frenos', intervalKm: 5000, defaultChecked: true },
      { id: 'filtro_aire', category: 'filtro_aire', label: 'Inspección / limpieza de filtro de aire', intervalKm: 5000, defaultChecked: true },
      { id: 'bujia', category: 'bujia', label: 'Inspección y calibración de bujía', intervalKm: 5000, defaultChecked: false },
      { id: 'refrigerante', category: 'refrigerante', label: 'Revisión nivel de refrigerante y batería', intervalKm: 5000, defaultChecked: true }
    ];
  }

  function getBikeGeneralTasks(bike) {
    if (Array.isArray(bike?.planMantenimiento) && bike.planMantenimiento.length) {
      const mapped = bike.planMantenimiento
        .filter(item => item.incluido_en_general !== false)
        .map((item, idx) => {
          const cat = MAINT_CATEGORIES[item.categoria] ? item.categoria : 'otro';
          return {
            id: item.id || `task_${idx}`,
            category: cat,
            label: item.nombre || 'Revisión periódica',
            intervalKm: parseNumericInput(item.cada_km) || 5000,
            defaultChecked: (parseNumericInput(item.cada_km) || 5000) <= 5000
          };
        });
      if (mapped.length) return mapped;
    }
    return getDefaultGeneralTasks(bike);
  }

  const DEFAULT_MANUAL_SECTIONS = [
    {
      categoria: 'Instrumentos y Comandos (Tablero)',
      diagrama_id: 'tablero_mandos',
      items: [
        {
          titulo: 'Testigos de advertencia e indicador de marcha',
          explicacion: 'Al girar la llave, los testigos de diagnóstico (ABS, falla de motor MIL, temperatura o presión de aceite) realizan una autocomprobación. Deben apagarse al encender el motor o superar los 10 km/h en el caso del ABS.'
        },
        {
          titulo: 'Botones de selección y reinicio (SEL / RESET)',
          explicacion: 'Permiten alternar entre Odómetro total (ODO), parciales (Trip 1 / Trip 2), reserva (Trip F), reloj y ajuste de brillo del panel.'
        }
      ]
    },
    {
      categoria: 'Sistema Eléctrico, Batería y Fusibles',
      diagrama_id: 'caja_fusibles',
      items: [
        {
          titulo: 'Caja de fusibles y repuestos',
          explicacion: 'Protege de forma independiente el circuito principal, encendido, señalización, iluminación, ventilador de radiador y módulo ABS. Reemplaza siempre por un fusible del mismo amperaje exacto.'
        },
        {
          titulo: 'Orden seguro de conexión de batería (12V)',
          explicacion: 'Para evitar cortocircuitos contra el chasis, desconecta primero el borne negativo (-) y luego el positivo (+). Al instalarla, conecta primero el positivo (+) y por último el negativo (-).'
        }
      ]
    },
    {
      categoria: 'Controles del Manillar y Conducción',
      diagrama_id: 'mandos_manillar',
      items: [
        {
          titulo: 'Interruptor de corte de encendido y arranque',
          explicacion: 'El mando derecho integra el corte de emergencia (OFF / RUN) y el pulsador de arranque. El sistema bloquea el encendido si hay una marcha engranada con el caballete lateral desplegado y sin embrague accionado.'
        },
        {
          titulo: 'Conmutador de luces, ráfaga (PASS) y direccionales',
          explicacion: 'El mando izquierdo agrupa el gatillo de ráfaga de luz alta, selector de luz alta/baja, direccionales con cancelación central y claxon.'
        }
      ]
    },
    {
      categoria: 'Puntos Clave de Inspección y Torques',
      diagrama_id: 'puntos_mantenimiento',
      items: [
        {
          titulo: 'Medición de aceite y holgura de cadena',
          explicacion: 'Verifica el nivel de aceite con la motocicleta totalmente vertical en suelo plano. Mide la holgura vertical de la cadena en el punto medio del tramo inferior entre el piñón y la corona.'
        },
        {
          titulo: 'Torques de apriete principales',
          explicacion: 'Respeta el torque del fabricante en el tapón de drenaje de aceite, bujía y tuercas de ejes delantero y trasero para evitar daños en roscas de aluminio.'
        }
      ]
    }
  ];

  let state = loadState();
  let currentView = 'resumen';
  let maintFilter = 'todos';
  let sobreTab = 'ficha';
  let configTab = 'mis_datos';
  let disassemblyCategoryFilter = 'Todas';
  let maskPrivateData = false;
  let manualSearchQuery = '';

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bikes)) {
          if (!parsed.userProfile) {
            parsed.userProfile = { name: 'Piloto', avatar: '' };
          }
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error leyendo localStorage:', e);
    }
    return {
      bikes: [],
      activeBikeId: null,
      userProfile: { name: 'Piloto', avatar: '' }
    };
  }

  function saveState(label = '● Guardado') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const indicator = document.getElementById('saveIndicator');
    if (indicator) {
      indicator.textContent = label;
      setTimeout(() => {
        indicator.textContent = '● Listo';
      }, 1800);
    }
  }

  function getActiveBike() {
    if (!state.bikes.length) return null;
    return state.bikes.find(b => b.id === state.activeBikeId) || state.bikes[0];
  }

  function formatMoney(val) {
    const num = Number(val);
    if (!num || isNaN(num)) return '$0';
    return '$' + Math.round(num).toLocaleString('es-CO');
  }

  function formatKm(val) {
    const num = Number(val) || 0;
    return num.toLocaleString('es-CO') + ' km';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function parseNumericInput(val) {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(/[^\d]/g, '');
    return cleaned ? parseInt(cleaned, 10) : 0;
  }

  function todayISO() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    const local = new Date(d.getTime() - off * 60000);
    return local.toISOString().split('T')[0];
  }

  function parseISODate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function daysUntil(dateStr) {
    const target = parseISODate(dateStr);
    if (!target) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
  }

  function daysBetween(dateA, dateB) {
    const d1 = parseISODate(dateA);
    const d2 = parseISODate(dateB);
    if (!d1 || !d2) return null;
    return Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  }

  /* ==================== TEMA CLARO / OSCURO ==================== */

  function updateThemeButton() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    const btn = document.getElementById('btnToggleTheme');
    if (btn) btn.textContent = isDark ? 'Cambiar a modo Claro' : 'Cambiar a modo Oscuro';
  }

  function toggleTheme() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    if (isDark) {
      delete document.documentElement.dataset.theme;
      localStorage.setItem(THEME_KEY, 'light');
    } else {
      document.documentElement.dataset.theme = 'dark';
      localStorage.setItem(THEME_KEY, 'dark');
    }
    updateThemeButton();
  }

  /* ==================== PERFIL DE USUARIO (BARRA SUPERIOR) ==================== */

  function renderUserProfileHeader() {
    const profile = state.userProfile || { name: 'Piloto', avatar: '' };
    const displayName = (profile.name || 'Piloto').trim() || 'Piloto';
    const initial = displayName.charAt(0).toUpperCase();

    const topName = document.getElementById('topbarUserName');
    const topAvatar = document.getElementById('topbarAvatar');
    const cfgPreview = document.getElementById('configAvatarPreview');
    const cfgNameInput = document.getElementById('userProfileName');

    if (topName) topName.textContent = displayName;
    if (cfgNameInput && document.activeElement !== cfgNameInput) {
      cfgNameInput.value = profile.name || '';
    }

    const avatarHtml = profile.avatar
      ? `<img src="${escapeHtml(profile.avatar)}" alt="${escapeHtml(displayName)}" />`
      : escapeHtml(initial);

    if (topAvatar) topAvatar.innerHTML = avatarHtml;
    if (cfgPreview) cfgPreview.innerHTML = avatarHtml;
  }

  /* ==================== PROMPT IA & IMPORTACIÓN JSON ==================== */

  function buildAiPromptText() {
    const brand = (document.getElementById('promptBrand')?.value || '').trim() || '[MARCA DE LA MOTO]';
    const model = (document.getElementById('promptModel')?.value || '').trim() || '[MODELO Y CILINDRAJE]';
    const year = (document.getElementById('promptYear')?.value || '').trim() || '[AÑO]';
    const odo = parseNumericInput(document.getElementById('promptOdometer')?.value);

    return `Actúa como un especialista técnico en motocicletas. Investiga el manual oficial de usuario y contrasta experiencias reales verificadas de múltiples propietarios para esta motocicleta:
- Marca: ${brand}
- Modelo: ${model}
- Año: ${year}

REGLAS OBLIGATORIAS PARA EL JSON:
1. ESTILO: No uses ningún emoji en ninguna parte del JSON. Redacta de forma técnica, clara y directa.
2. SEGURIDAD: Está PROHIBIDO incluir cédula, nombre del titular, placa, serial de chasis o serial de motor.
3. FICHA TÉCNICA ("ficha_tecnica"): Agrupa los datos reales del manual en tablas ("Motor", "Chasis y Suspensión", "Frenos y Llantas", "Dimensiones y Capacidades", "Sistema Eléctrico").
4. MANUAL DIDÁCTICO ("manual_adicionales"): Incluye exactamente 4 bloques usando estos 4 valores de "diagrama_id": "tablero_mandos", "caja_fusibles", "mandos_manillar" y "puntos_mantenimiento". Detalla testigos reales del tablero, amperajes de fusibles, orden de batería, mandos del manillar y torques oficiales de este modelo.
5. PLAN DE MANTENIMIENTO ("plan_mantenimiento"): Usa únicamente estas categorías válidas en "categoria": "aceite", "filtro_aceite", "filtro_aire", "arrastre", "frenos", "llantas", "bujia", "refrigerante", "electrico".
6. DESMONTAJE ("desmontaje"): Usa categorías como "Sillín", "Tapas laterales", "Batería y Fusibles", "Filtro de aire", "Carenado / Farola".
7. Responde ÚNICAMENTE con un bloque JSON válido con esta estructura exacta:

{
  "marca": "${brand}",
  "modelo": "${model}",
  "anio": "${year}",
  "kilometraje_actual": ${odo},
  "intervalo_aceite_km": 3000,
  "specs_rapidas": {
    "aceite_motor": "Ej. 10W-40 Sintético (1.05 L con filtro)",
    "presion_delantera": "Ej. 29 PSI",
    "presion_trasera": "Ej. 33 PSI",
    "holgura_cadena": "Ej. 30 - 40 mm",
    "bujia": "Ej. NGK MR8E-9",
    "bateria": "Ej. 12V 5Ah (GTZ6V)"
  },
  "ficha_tecnica": {
    "Motor": [
      { "especificacion": "Tipo de motor", "detalle": "..." },
      { "especificacion": "Cilindraje", "detalle": "..." },
      { "especificacion": "Potencia máxima", "detalle": "..." },
      { "especificacion": "Torque máximo", "detalle": "..." },
      { "especificacion": "Alimentación y transmisión", "detalle": "..." }
    ],
    "Chasis y Suspensión": [
      { "especificacion": "Tipo de chasis", "detalle": "..." },
      { "especificacion": "Suspensión delantera", "detalle": "..." },
      { "especificacion": "Suspensión trasera", "detalle": "..." }
    ],
    "Frenos y Llantas": [
      { "especificacion": "Freno delantero", "detalle": "..." },
      { "especificacion": "Freno trasero", "detalle": "..." },
      { "especificacion": "Llanta delantera", "detalle": "..." },
      { "especificacion": "Llanta trasera", "detalle": "..." }
    ],
    "Dimensiones y Capacidades": [
      { "especificacion": "Capacidad de combustible", "detalle": "..." },
      { "especificacion": "Capacidad de aceite", "detalle": "..." },
      { "especificacion": "Peso en orden de marcha", "detalle": "..." }
    ],
    "Sistema Eléctrico": [
      { "especificacion": "Batería", "detalle": "..." },
      { "especificacion": "Bujía estándar", "detalle": "..." },
      { "especificacion": "Iluminación", "detalle": "..." }
    ]
  },
  "manual_adicionales": [
    {
      "categoria": "Instrumentos y Comandos (Tablero)",
      "diagrama_id": "tablero_mandos",
      "items": [
        { "titulo": "Testigos e indicadores del tablero", "explicacion": "..." },
        { "titulo": "Botones de configuración y viajes", "explicacion": "..." }
      ]
    },
    {
      "categoria": "Sistema Eléctrico, Batería y Fusibles",
      "diagrama_id": "caja_fusibles",
      "items": [
        { "titulo": "Ubicación y amperaje de fusibles", "explicacion": "..." },
        { "titulo": "Conexión segura de batería", "explicacion": "..." }
      ]
    },
    {
      "categoria": "Controles del Manillar y Conducción",
      "diagrama_id": "mandos_manillar",
      "items": [
        { "titulo": "Mando derecho y bloqueo de seguridad", "explicacion": "..." },
        { "titulo": "Mando izquierdo y embrague", "explicacion": "..." }
      ]
    },
    {
      "categoria": "Puntos Clave de Inspección y Torques",
      "diagrama_id": "puntos_mantenimiento",
      "items": [
        { "titulo": "Medición de aceite y tensión de cadena", "explicacion": "..." },
        { "titulo": "Torques oficiales (drenaje, ejes, bujía)", "explicacion": "..." }
      ]
    }
  ],
  "plan_mantenimiento": [
    { "id": "aceite_motor", "categoria": "aceite", "nombre": "Cambio de aceite de motor", "cada_km": 3000, "cada_meses": 6, "incluido_en_general": true, "detalle": "..." },
    { "id": "filtro_aceite", "categoria": "filtro_aceite", "nombre": "Cambio de filtro de aceite", "cada_km": 5000, "cada_meses": 6, "incluido_en_general": true, "detalle": "..." },
    { "id": "filtro_aire", "categoria": "filtro_aire", "nombre": "Inspección o cambio de filtro de aire", "cada_km": 5000, "cada_meses": 6, "incluido_en_general": true, "detalle": "..." },
    { "id": "cadena_arrastre", "categoria": "arrastre", "nombre": "Limpieza, lubricación y holgura de cadena", "cada_km": 500, "cada_meses": 1, "incluido_en_general": true, "detalle": "..." },
    { "id": "frenos_liquido", "categoria": "frenos", "nombre": "Revisión de pastillas y líquido de frenos", "cada_km": 5000, "cada_meses": 6, "incluido_en_general": true, "detalle": "..." },
    { "id": "presion_llantas", "categoria": "llantas", "nombre": "Calibración presión de llantas", "cada_km": 1000, "cada_meses": 1, "incluido_en_general": true, "detalle": "..." },
    { "id": "bujia_encendido", "categoria": "bujia", "nombre": "Inspección y calibración de bujía", "cada_km": 5000, "cada_meses": 6, "incluido_en_general": false, "detalle": "..." },
    { "id": "refrigerante_bat", "categoria": "refrigerante", "nombre": "Revisión de refrigerante y carga de batería", "cada_km": 5000, "cada_meses": 6, "incluido_en_general": true, "detalle": "..." }
  ],
  "recomendaciones_usuarios": [
    { "titulo": "...", "detalle": "...", "consenso": "Verificado por propietarios del modelo" }
  ],
  "desmontaje": [
    { "categoria": "Sillín", "titulo": "Cómo retirar el sillín", "herramientas": "Llave de encendido", "pasos": ["Paso 1...", "Paso 2..."] },
    { "categoria": "Batería y Fusibles", "titulo": "Acceso a batería y caja de fusibles", "herramientas": "Destornillador de estrella", "pasos": ["Paso 1...", "Paso 2..."] }
  ]
}`;
  }

  function refreshPromptPreview() {
    const area = document.getElementById('aiPromptPreview');
    if (area) area.value = buildAiPromptText();
  }

  function buildFichaTablesFromLegacyManual(manualArr) {
    if (!Array.isArray(manualArr) || !manualArr.length) {
      return {
        'Especificaciones Generales': [
          { especificacion: 'Estado', detalle: 'Sin especificaciones detalladas cargadas' }
        ]
      };
    }
    return {
      'Especificaciones del Manual': manualArr.map(m => ({
        especificacion: m.titulo || 'Dato técnico',
        detalle: [m.valor, m.nota].filter(Boolean).join(' · ')
      }))
    };
  }

  function importMotoFromJsonText(rawText) {
    const feedback = document.getElementById('jsonImportFeedback');
    try {
      let cleaned = rawText.trim();
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const data = JSON.parse(cleaned);

      if (!data || typeof data !== 'object' || (!data.modelo && !data.marca)) {
        throw new Error('El JSON debe incluir al menos "marca" y "modelo".');
      }

      const odoInput = parseNumericInput(document.getElementById('promptOdometer')?.value);
      const initialKm = parseNumericInput(data.kilometraje_actual) || odoInput || 0;
      const oilInterval = parseNumericInput(data.intervalo_aceite_km) || 3000;

      const specsRapidas = (data.specs_rapidas && typeof data.specs_rapidas === 'object')
        ? {
            aceite_motor: String(data.specs_rapidas.aceite_motor || '').trim(),
            presion_delantera: String(data.specs_rapidas.presion_delantera || '').trim(),
            presion_trasera: String(data.specs_rapidas.presion_trasera || '').trim(),
            holgura_cadena: String(data.specs_rapidas.holgura_cadena || '').trim(),
            bujia: String(data.specs_rapidas.bujia || '').trim(),
            bateria: String(data.specs_rapidas.bateria || '').trim()
          }
        : {};

      const fichaTecnica = (data.ficha_tecnica && typeof data.ficha_tecnica === 'object')
        ? data.ficha_tecnica
        : buildFichaTablesFromLegacyManual(data.manual);

      const planMantenimiento = Array.isArray(data.plan_mantenimiento) && data.plan_mantenimiento.length
        ? data.plan_mantenimiento.map((item, idx) => ({
            id: String(item.id || `plan_${idx}`),
            categoria: MAINT_CATEGORIES[item.categoria] ? item.categoria : 'otro',
            nombre: String(item.nombre || 'Mantenimiento periódico'),
            cada_km: parseNumericInput(item.cada_km) || 5000,
            cada_meses: parseNumericInput(item.cada_meses) || 6,
            incluido_en_general: item.incluido_en_general !== false,
            detalle: String(item.detalle || '')
          }))
        : [
            { id: 'aceite_motor', categoria: 'aceite', nombre: 'Cambio de aceite de motor', cada_km: oilInterval, cada_meses: 6, incluido_en_general: true, detalle: 'Según intervalo recomendado del fabricante.' },
            { id: 'filtro_aceite', categoria: 'filtro_aceite', nombre: 'Reemplazo de filtro de aceite', cada_km: 5000, cada_meses: 6, incluido_en_general: true, detalle: 'Cambiar junto con el servicio general.' },
            { id: 'filtro_aire', categoria: 'filtro_aire', nombre: 'Inspección / limpieza de filtro de aire', cada_km: 5000, cada_meses: 6, incluido_en_general: true, detalle: 'Revisar estado periódicamente.' },
            { id: 'frenos_liquido', categoria: 'frenos', nombre: 'Revisión de pastillas y líquido de frenos', cada_km: 5000, cada_meses: 6, incluido_en_general: true, detalle: 'Verificar desgaste de pastillas y nivel de líquido.' },
            { id: 'bujia_inspeccion', categoria: 'bujia', nombre: 'Inspección y calibración de bujía', cada_km: 5000, cada_meses: 6, incluido_en_general: false, detalle: 'Limpiar y revisar calibración del electrodo.' },
            { id: 'cadena_arrastre', categoria: 'arrastre', nombre: 'Lubricación y tensión de cadena', cada_km: 500, cada_meses: 1, incluido_en_general: true, detalle: 'Limpiar, lubricar y verificar holgura.' }
          ];

      const newBike = {
        id: 'moto_' + Date.now(),
        marca: String(data.marca || 'Moto').trim(),
        modelo: String(data.modelo || '').trim(),
        anio: String(data.anio || '').trim(),
        resumen: String(data.resumen_modelo || '').trim(),
        odometer: initialKm,
        oilIntervalKm: oilInterval,
        lastOilChangeKm: 0,
        specsRapidas,
        fichaTecnica,
        planMantenimiento,
        manualAdicionales: Array.isArray(data.manual_adicionales) && data.manual_adicionales.length
          ? data.manual_adicionales
          : DEFAULT_MANUAL_SECTIONS,
        manual: Array.isArray(data.manual) ? data.manual : [],
        tips: Array.isArray(data.recomendaciones_usuarios) ? data.recomendaciones_usuarios.map(t => ({
          id: 'tip_' + Math.random().toString(36).slice(2, 8),
          titulo: String(t.titulo || 'Recomendación'),
          detalle: String(t.detalle || ''),
          consenso: String(t.consenso || 'Comunidad verificada')
        })) : [],
        disassembly: Array.isArray(data.desmontaje) ? data.desmontaje.map(d => ({
          id: 'dis_' + Math.random().toString(36).slice(2, 8),
          categoria: String(d.categoria || 'Otros accesos'),
          titulo: String(d.titulo || 'Guía de acceso'),
          herramientas: String(d.herramientas || 'Herramienta básica'),
          pasos: Array.isArray(d.pasos) ? d.pasos.map(String) : []
        })) : [],
        invoices: [],
        fuelLogs: [],
        documents: [],
        privateData: {
          ownerName: '',
          ownerId: '',
          plate: '',
          color: '',
          chassis: '',
          engine: '',
          purchaseDate: '',
          emergency: '',
          notes: ''
        }
      };

      state.bikes.push(newBike);
      state.activeBikeId = newBike.id;
      saveState('● Moto agregada');

      document.getElementById('motoJsonInput').value = '';
      if (feedback) feedback.textContent = '';
      currentView = 'resumen';
      renderApp();
    } catch (err) {
      if (feedback) {
        feedback.style.color = 'var(--danger-ink)';
        feedback.textContent = 'Error al leer el JSON: ' + err.message;
      }
    }
  }

  /* ==================== CÁLCULOS DE MANTENIMIENTO, ALERTAS Y RTM ==================== */

  function getLastServiceKmForCategories(bike, categories) {
    let lastKm = 0;
    let lastDate = null;
    bike.invoices.forEach(inv => {
      const matched = inv.items.some(it => categories.includes(it.category));
      if (matched && inv.km >= lastKm) {
        lastKm = inv.km;
        lastDate = inv.date;
      }
    });
    return { lastKm, lastDate };
  }

  function evaluateMaintenanceAlerts(bike) {
    const odo = Number(bike.odometer) || 0;
    const oilInterval = Number(bike.oilIntervalKm) || 3000;

    const lastGeneral = getLastServiceKmForCategories(bike, ['general']);
    const currentMilestone = Math.floor(odo / 5000) * 5000;
    const generalPending = currentMilestone >= 5000 && lastGeneral.lastKm < (currentMilestone - 500);

    const componentChecks = (Array.isArray(bike.planMantenimiento) && bike.planMantenimiento.length)
      ? bike.planMantenimiento
          .filter(p => p.categoria && p.categoria !== 'general' && p.categoria !== 'otro')
          .map(p => {
            const iv = parseNumericInput(p.cada_km) || 5000;
            return {
              key: p.id || p.categoria,
              title: p.nombre,
              categories: [p.categoria],
              intervalKm: iv,
              intervalMonths: parseNumericInput(p.cada_meses) || 6,
              warnThresholdKm: Math.max(100, Math.round(iv * 0.1)),
              note: p.detalle || `Cada ${iv.toLocaleString('es-CO')} km según manual`
            };
          })
      : [
          {
            key: 'aceite',
            title: 'Cambio de aceite de motor',
            categories: ['aceite'],
            intervalKm: oilInterval,
            intervalMonths: 6,
            warnThresholdKm: 350,
            note: `Cada ${oilInterval.toLocaleString('es-CO')} km según manual`
          },
          {
            key: 'filtro_aceite',
            title: 'Cambio de filtro de aceite',
            categories: ['filtro_aceite'],
            intervalKm: 5000,
            intervalMonths: 6,
            warnThresholdKm: 400,
            note: 'Cada 5.000 km'
          },
          {
            key: 'filtro_aire',
            title: 'Inspección / limpieza de filtro de aire',
            categories: ['filtro_aire'],
            intervalKm: 5000,
            intervalMonths: 6,
            warnThresholdKm: 400,
            note: 'Cada 5.000 km'
          },
          {
            key: 'frenos',
            title: 'Revisión de pastillas y líquido de frenos',
            categories: ['frenos'],
            intervalKm: 5000,
            intervalMonths: 6,
            warnThresholdKm: 400,
            note: 'Cada 5.000 km'
          },
          {
            key: 'bujia',
            title: 'Inspección y calibración de bujía',
            categories: ['bujia'],
            intervalKm: 5000,
            intervalMonths: 6,
            warnThresholdKm: 400,
            note: 'Cada 5.000 km'
          },
          {
            key: 'arrastre',
            title: 'Limpieza, lubricación y holgura de cadena',
            categories: ['arrastre'],
            intervalKm: 500,
            intervalMonths: 1,
            warnThresholdKm: 100,
            note: 'Cada 500 km'
          },
          {
            key: 'refrigerante',
            title: 'Revisión nivel de refrigerante y batería',
            categories: ['refrigerante'],
            intervalKm: 5000,
            intervalMonths: 6,
            warnThresholdKm: 400,
            note: 'Cada 5.000 km'
          }
        ];

    const dueItems = [];
    componentChecks.forEach(chk => {
      const { lastKm, lastDate } = getLastServiceKmForCategories(bike, chk.categories);
      const nextTargetKm = lastKm + chk.intervalKm;
      const remainingKm = nextTargetKm - odo;

      let overdueByTime = false;
      if (lastDate && chk.intervalKm >= 3000) {
        const elapsedDays = daysBetween(lastDate, todayISO());
        const maxDays = (chk.intervalMonths || 6) * 30;
        if (elapsedDays !== null && elapsedDays >= maxDays) {
          overdueByTime = true;
        }
      }

      if (remainingKm <= chk.warnThresholdKm || overdueByTime) {
        dueItems.push({
          ...chk,
          lastKm,
          nextTargetKm,
          remainingKm,
          overdue: remainingKm <= 0 || overdueByTime,
          overdueByTime
        });
      }
    });

    const oilCheck = getLastServiceKmForCategories(bike, ['aceite']);
    const oilTarget = oilCheck.lastKm + oilInterval;
    const oilRemaining = oilTarget - odo;
    const oilUsed = Math.max(0, odo - oilCheck.lastKm);
    const oilPct = Math.min(100, Math.round((oilUsed / Math.max(1, oilInterval)) * 100));

    return {
      generalPending,
      currentMilestone,
      dueItems,
      oil: {
        lastOilKm: oilCheck.lastKm,
        nextOilTarget: oilTarget,
        remaining: oilRemaining,
        pct: oilPct
      }
    };
  }

  function evaluateTecnomecanica(bike) {
    const purchaseDate = bike.privateData?.purchaseDate;
    const modelYear = parseInt(bike.anio, 10);
    const currentYear = new Date().getFullYear();

    const regDate = parseISODate(purchaseDate);
    if (regDate) {
      const firstDue = new Date(regDate.getFullYear() + 2, regDate.getMonth(), regDate.getDate());
      const dueISO = `${firstDue.getFullYear()}-${String(firstDue.getMonth() + 1).padStart(2, '0')}-${String(firstDue.getDate()).padStart(2, '0')}`;
      const daysLeft = daysUntil(dueISO);

      if (daysLeft > 30) {
        const monthsLeft = Math.floor(daysLeft / 30);
        return {
          status: 'optimo',
          badge: 'Óptimo · No aplica aún',
          title: 'Tecnomecánica exenta (moto nueva)',
          detail: `Matriculada el ${purchaseDate}. La primera revisión aplica a los 2 años (${dueISO}). Te quedan aprox. ${monthsLeft} mes(es) (${daysLeft} días).`,
          hasDate: true
        };
      } else if (daysLeft >= 0) {
        return {
          status: 'proximo',
          badge: `Vence en ${daysLeft} días`,
          title: 'Primera Tecnomecánica próxima',
          detail: `Cumple 2 años desde matrícula el ${dueISO}. Programa tu revisión pronto.`,
          hasDate: true
        };
      } else {
        return {
          status: 'vencido',
          badge: 'Requiere revisión',
          title: 'Tecnomecánica requerida',
          detail: `Superó los 2 años desde matrícula (${dueISO}). Verifica tu certificado vigente.`,
          hasDate: true
        };
      }
    }

    if (!isNaN(modelYear) && modelYear >= currentYear) {
      return {
        status: 'optimo',
        badge: 'Óptimo · No aplica aún',
        title: 'Tecnomecánica exenta (menos de 2 años)',
        detail: `Modelo ${modelYear} nuevo. Ingresa tu fecha exacta de matrícula en Configuración → Mis datos para ver la cuenta regresiva.`,
        hasDate: false
      };
    }

    return {
      status: 'sin_fecha',
      badge: 'Configurar fecha',
      title: 'Estado de Tecnomecánica',
      detail: 'Registra la fecha de matrícula en Configuración → Mis datos para calcular automáticamente tu vigencia.',
      hasDate: false
    };
  }

  function getMaintenanceTotals(bike) {
    let totalSpent = 0;
    let totalItems = 0;
    bike.invoices.forEach(inv => {
      totalSpent += Number(inv.totalCost) || inv.items.reduce((s, it) => s + (Number(it.cost) || 0), 0);
      totalItems += inv.items.length;
    });
    const docsSpent = bike.documents.reduce((acc, d) => acc + (Number(d.cost) || 0), 0);
    return {
      invoicesCount: bike.invoices.length,
      totalItems,
      maintSpent: totalSpent,
      docsSpent,
      generalBudgetTotal: totalSpent + docsSpent
    };
  }

  function getFuelAnalytics(bike) {
    const sorted = [...bike.fuelLogs].sort((a, b) => a.km - b.km || a.date.localeCompare(b.date));
    const enriched = sorted.map((entry, idx) => {
      if (idx === 0) {
        return { ...entry, deltaKm: null, deltaDays: null, prevKm: null, prevDate: null, prevLevel: null };
      }
      const prev = sorted[idx - 1];
      const deltaKm = entry.km - prev.km;
      const deltaDays = daysBetween(prev.date, entry.date);
      return {
        ...entry,
        deltaKm: deltaKm > 0 ? deltaKm : null,
        deltaDays,
        prevKm: prev.km,
        prevDate: prev.date,
        prevLevel: prev.level
      };
    });

    const validCycles = enriched.filter(e => e.deltaKm !== null && e.deltaKm > 0);
    const avgCycleKm = validCycles.length
      ? Math.round(validCycles.reduce((s, e) => s + e.deltaKm, 0) / validCycles.length)
      : null;
    const lastCycleKm = validCycles.length ? validCycles[validCycles.length - 1].deltaKm : null;

    const validTimeCycles = enriched.filter(e => e.deltaDays !== null && e.deltaDays > 0);
    const avgCycleDays = validTimeCycles.length
      ? Math.round(validTimeCycles.reduce((s, e) => s + e.deltaDays, 0) / validTimeCycles.length)
      : null;
    const lastCycleDays = validTimeCycles.length ? validTimeCycles[validTimeCycles.length - 1].deltaDays : null;

    const pricedLogs = bike.fuelLogs.filter(e => e.cost !== null && e.cost > 0);
    const totalFuelSpent = pricedLogs.reduce((s, e) => s + Number(e.cost), 0);

    return {
      logsNewestFirst: enriched.reverse(),
      avgCycleKm,
      lastCycleKm,
      avgCycleDays,
      lastCycleDays,
      totalFuelSpent,
      pricedCount: pricedLogs.length,
      totalCount: bike.fuelLogs.length
    };
  }

  /* ==================== DIAGRAMAS DIDÁCTICOS SVG DEL MANUAL ==================== */

  function renderOfficialDiagramSvg(diagramId, bike) {
    const specs = bike?.specsRapidas || {};
    const batLabel = escapeHtml(specs.bateria || 'BATERÍA 12V');
    const chainLabel = escapeHtml(specs.holgura_cadena || 'Holgura según manual');
    const frontPsi = escapeHtml(specs.presion_delantera || 'Ver manual');
    const rearPsi = escapeHtml(specs.presion_trasera || 'Ver manual');

    if (diagramId === 'tablero_mandos') {
      return `
        <div class="manual-diagram-box">
          <svg viewBox="0 0 540 190" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama tablero LCD">
            <rect x="30" y="18" width="480" height="145" rx="22" stroke="currentColor" stroke-width="2.2" fill="var(--sidebar)"/>
            <rect x="52" y="34" width="436" height="112" rx="14" stroke="var(--accent)" stroke-width="1.5" fill="var(--paper)"/>
            <rect x="72" y="48" width="260" height="14" rx="4" fill="var(--chip-bg)" stroke="currentColor" stroke-width="1"/>
            <rect x="72" y="48" width="185" height="14" rx="4" fill="var(--accent)"/>
            <text x="74" y="75" fill="currentColor" font-size="10" font-family="monospace">TACÓMETRO RPM · ZONA ÓPTIMA / CORTE</text>
            <rect x="348" y="46" width="56" height="22" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.4"/>
            <text x="376" y="61" text-anchor="middle" fill="var(--accent-ink)" font-size="10" font-weight="bold" font-family="sans-serif">SHIFT</text>
            <text x="150" y="122" text-anchor="middle" fill="currentColor" font-size="38" font-weight="bold" font-family="monospace">084</text>
            <text x="205" y="122" fill="var(--muted)" font-size="11" font-family="sans-serif">km/h</text>
            <rect x="255" y="88" width="42" height="42" rx="8" stroke="currentColor" stroke-width="1.5"/>
            <text x="276" y="116" text-anchor="middle" fill="currentColor" font-size="22" font-weight="bold" font-family="monospace">4</text>
            <circle cx="430" cy="60" r="10" fill="var(--warn-bg)" stroke="var(--warn-ink)" stroke-width="1.3"/>
            <text x="430" y="63" text-anchor="middle" fill="var(--warn-ink)" font-size="8" font-weight="bold">MIL</text>
            <circle cx="462" cy="60" r="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.3"/>
            <text x="462" y="63" text-anchor="middle" fill="var(--accent-ink)" font-size="9" font-weight="bold">N</text>
            <rect x="348" y="108" width="54" height="22" rx="6" fill="var(--chip-bg)" stroke="currentColor" stroke-width="1.2"/>
            <text x="375" y="123" text-anchor="middle" fill="currentColor" font-size="10" font-weight="bold">SEL</text>
            <rect x="414" y="108" width="58" height="22" rx="6" fill="var(--chip-bg)" stroke="currentColor" stroke-width="1.2"/>
            <text x="443" y="123" text-anchor="middle" fill="currentColor" font-size="10" font-weight="bold">RESET</text>
          </svg>
          <div class="manual-diagram-caption">Esquema de referencia del panel de instrumentos: tacómetro, velocímetro, marcha engranada, testigos de diagnóstico y botones SEL/RESET.</div>
        </div>
      `;
    }

    if (diagramId === 'caja_fusibles') {
      return `
        <div class="manual-diagram-box">
          <svg viewBox="0 0 540 175" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama batería y caja de fusibles">
            <rect x="30" y="25" width="190" height="125" rx="12" fill="var(--sidebar)" stroke="currentColor" stroke-width="1.8"/>
            <text x="125" y="50" text-anchor="middle" fill="currentColor" font-size="11" font-weight="bold">${batLabel}</text>
            <rect x="48" y="66" width="64" height="36" rx="6" fill="var(--danger-bg)" stroke="var(--danger-ink)" stroke-width="1.4"/>
            <text x="80" y="88" text-anchor="middle" fill="var(--danger-ink)" font-size="11" font-weight="bold">(+) 1° Conectar</text>
            <rect x="136" y="66" width="66" height="36" rx="6" fill="var(--chip-bg)" stroke="currentColor" stroke-width="1.4"/>
            <text x="169" y="88" text-anchor="middle" fill="currentColor" font-size="11" font-weight="bold">(-) 1° Quitar</text>
            <text x="125" y="126" text-anchor="middle" fill="var(--muted)" font-size="10">Secuencia segura de bornes</text>
            <rect x="245" y="25" width="265" height="125" rx="12" fill="var(--sidebar)" stroke="var(--accent)" stroke-width="1.8"/>
            <text x="377" y="48" text-anchor="middle" fill="var(--accent-ink)" font-size="12" font-weight="bold">CAJA DE FUSIBLES Y RESPALDOS</text>
            <rect x="262" y="60" width="54" height="32" rx="5" fill="var(--paper)" stroke="currentColor"/><text x="289" y="80" text-anchor="middle" fill="currentColor" font-size="10">Main</text>
            <rect x="323" y="60" width="54" height="32" rx="5" fill="var(--paper)" stroke="currentColor"/><text x="350" y="80" text-anchor="middle" fill="currentColor" font-size="10">Ignición</text>
            <rect x="384" y="60" width="54" height="32" rx="5" fill="var(--paper)" stroke="currentColor"/><text x="411" y="80" text-anchor="middle" fill="currentColor" font-size="10">Señal</text>
            <rect x="445" y="60" width="50" height="32" rx="5" fill="var(--paper)" stroke="currentColor"/><text x="470" y="80" text-anchor="middle" fill="currentColor" font-size="10">Luces</text>
            <rect x="262" y="102" width="72" height="32" rx="5" fill="var(--paper)" stroke="currentColor"/><text x="298" y="122" text-anchor="middle" fill="currentColor" font-size="10">Ventilador</text>
            <rect x="342" y="102" width="72" height="32" rx="5" fill="var(--paper)" stroke="currentColor"/><text x="378" y="122" text-anchor="middle" fill="currentColor" font-size="10">ABS</text>
            <rect x="422" y="102" width="73" height="32" rx="5" fill="var(--accent-soft)" stroke="var(--accent)"/><text x="458" y="122" text-anchor="middle" fill="var(--accent-ink)" font-size="10">Repuesto</text>
          </svg>
          <div class="manual-diagram-caption">Orden de desconexión de bornes y distribución de circuitos protegidos por fusibles.</div>
        </div>
      `;
    }

    if (diagramId === 'mandos_manillar') {
      return `
        <div class="manual-diagram-box">
          <svg viewBox="0 0 540 165" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama mandos del manillar">
            <rect x="30" y="22" width="225" height="120" rx="12" fill="var(--sidebar)" stroke="currentColor" stroke-width="1.6"/>
            <text x="142" y="45" text-anchor="middle" fill="currentColor" font-size="12" font-weight="bold">MANDO IZQUIERDO</text>
            <text x="48" y="70" fill="currentColor" font-size="11">• Gatillo frontal: Ráfaga luz alta (PASS)</text>
            <text x="48" y="90" fill="currentColor" font-size="11">• Selector superior: Luz Alta / Baja</text>
            <text x="48" y="110" fill="currentColor" font-size="11">• Deslizador central: Direccionales</text>
            <text x="48" y="130" fill="currentColor" font-size="11">• Botón inferior: Claxon / Bocina</text>

            <rect x="285" y="22" width="225" height="120" rx="12" fill="var(--sidebar)" stroke="var(--accent)" stroke-width="1.6"/>
            <text x="397" y="45" text-anchor="middle" fill="var(--accent-ink)" font-size="12" font-weight="bold">MANDO DERECHO</text>
            <text x="303" y="72" fill="currentColor" font-size="11">• Arriba: Corte de encendido (OFF)</text>
            <text x="303" y="94" fill="currentColor" font-size="11">• Centro: Encendido listo (RUN)</text>
            <text x="303" y="116" fill="currentColor" font-size="11">• Abajo: Arranque eléctrico (START)</text>
          </svg>
          <div class="manual-diagram-caption">Distribución ergonómica de controles en manillar izquierdo y derecho.</div>
        </div>
      `;
    }

    return `
      <div class="manual-diagram-box">
        <svg viewBox="0 0 540 165" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama puntos de inspección">
          <rect x="30" y="22" width="230" height="120" rx="12" fill="var(--sidebar)" stroke="currentColor" stroke-width="1.6"/>
          <text x="145" y="46" text-anchor="middle" fill="currentColor" font-size="12" font-weight="bold">HOLGURA DE CADENA</text>
          <circle cx="75" cy="95" r="18" stroke="currentColor" stroke-width="2"/>
          <circle cx="215" cy="95" r="24" stroke="currentColor" stroke-width="2"/>
          <line x1="75" y1="77" x2="215" y2="71" stroke="currentColor" stroke-width="2"/>
          <line x1="75" y1="113" x2="215" y2="119" stroke="var(--accent)" stroke-width="2.2" stroke-dasharray="4 3"/>
          <text x="145" y="102" text-anchor="middle" fill="var(--accent-ink)" font-size="11" font-weight="bold">${chainLabel}</text>

          <rect x="280" y="22" width="230" height="120" rx="12" fill="var(--sidebar)" stroke="var(--accent)" stroke-width="1.6"/>
          <text x="395" y="46" text-anchor="middle" fill="var(--accent-ink)" font-size="12" font-weight="bold">NIVEL DE ACEITE Y LLANTAS</text>
          <circle cx="330" cy="94" r="24" fill="var(--paper)" stroke="currentColor" stroke-width="2"/>
          <path d="M308 98 A24 24 0 0 0 352 98 Z" fill="var(--warn-ink)"/>
          <line x1="312" y1="84" x2="348" y2="84" stroke="var(--accent)" stroke-width="1.2"/>
          <text x="395" y="84" fill="currentColor" font-size="11">• Nivel entre MIN y MAX</text>
          <text x="395" y="102" fill="currentColor" font-size="11">• Delantera: ${frontPsi}</text>
          <text x="395" y="120" fill="currentColor" font-size="11">• Trasera: ${rearPsi}</text>
        </svg>
        <div class="manual-diagram-caption">Referencia visual de tensión de cadena en punto medio, nivel de aceite y presiones en frío.</div>
      </div>
    `;
  }

  /* ==================== RENDERIZADO PRINCIPAL ==================== */

  function renderApp() {
    updateThemeButton();
    renderUserProfileHeader();

    const dateLabel = document.getElementById('todayDateLabel');
    if (dateLabel) {
      dateLabel.textContent = new Date().toLocaleDateString('es-CO', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });
    }

    const bike = getActiveBike();
    const onboarding = document.getElementById('viewOnboarding');
    const workspace = document.getElementById('bikeWorkspace');
    const garageWrap = document.getElementById('garageSelectorWrap');
    const cancelOnboardingBtn = document.getElementById('btnCancelOnboarding');

    if (!bike) {
      onboarding.hidden = false;
      workspace.hidden = true;
      garageWrap.hidden = true;
      if (cancelOnboardingBtn) cancelOnboardingBtn.hidden = true;
      document.getElementById('sidebarBikeSubtitle').textContent = 'Garaje vacío';
      document.getElementById('topbarSectionTitle').textContent = 'Nueva Motocicleta';
      document.getElementById('footerBikeLabel').textContent = 'Sin vehículo activo';
      refreshPromptPreview();
      return;
    }

    if (currentView === 'nueva_moto') {
      onboarding.hidden = false;
      workspace.hidden = true;
      garageWrap.hidden = false;
      if (cancelOnboardingBtn) cancelOnboardingBtn.hidden = false;
      renderBikeSelector();
      refreshPromptPreview();
      document.getElementById('topbarSectionTitle').textContent = 'Agregar otra moto';
      return;
    }

    onboarding.hidden = true;
    workspace.hidden = false;
    garageWrap.hidden = false;

    renderBikeSelector();

    const titleFull = `${bike.marca} ${bike.modelo}${bike.anio ? ' (' + bike.anio + ')' : ''}`;
    document.getElementById('sidebarBikeSubtitle').textContent = titleFull;
    document.getElementById('footerBikeLabel').textContent = titleFull;

    document.getElementById('countMantenimiento').textContent = bike.invoices.length;
    document.getElementById('countGasolina').textContent = bike.fuelLogs.length;

    document.querySelectorAll('#sidebarNav .page-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === currentView);
    });
    document.querySelectorAll('.mobile-bottom-nav .mobile-nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === currentView);
    });

    const sectionTitles = {
      resumen: 'Resumen',
      mantenimiento: 'Mantenimiento',
      gasolina: 'Gasolina',
      sobre_moto: 'Sobre tu moto',
      configuracion: 'Configuración'
    };
    document.getElementById('topbarSectionTitle').textContent = sectionTitles[currentView] || 'Resumen';

    document.querySelectorAll('#bikeWorkspace > .view-section').forEach(sec => {
      sec.hidden = sec.id !== `view-${currentView}`;
    });

    renderResumen(bike);
    renderMantenimiento(bike);
    renderGasolina(bike);
    renderSobreTuMoto(bike);
    renderConfiguracion(bike);
  }

  function renderBikeSelector() {
    const sel = document.getElementById('bikeSelector');
    sel.innerHTML = state.bikes.map(b => {
      const label = `${b.marca} ${b.modelo} ${b.anio ? '(' + b.anio + ')' : ''}`;
      return `<option value="${b.id}" ${b.id === state.activeBikeId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');
  }

  function renderResumen(bike) {
    document.getElementById('bikeHeroMeta').textContent = `${bike.marca.toUpperCase()} · MODELO ${bike.anio || 'N/A'}`;
    document.getElementById('bikeHeroTitle').textContent = `${bike.marca} ${bike.modelo}`;

    const specs = bike.specsRapidas || {};
    const quickParts = [`Odómetro actual: ${formatKm(bike.odometer)}`];
    if (specs.presion_delantera || specs.presion_trasera) {
      quickParts.push(`Llantas: ${specs.presion_delantera || '-'} / ${specs.presion_trasera || '-'}`);
    }
    if (specs.aceite_motor) {
      quickParts.push(`Aceite: ${specs.aceite_motor}`);
    }
    document.getElementById('bikeHeroQuickSpecs').textContent = quickParts.join(' · ');

    const evalAlerts = evaluateMaintenanceAlerts(bike);
    const rtm = evaluateTecnomecanica(bike);
    const totals = getMaintenanceTotals(bike);
    const fuel = getFuelAnalytics(bike);

    const banner = document.getElementById('topMaintenanceAlertBanner');
    if (evalAlerts.generalPending || evalAlerts.dueItems.length > 0) {
      banner.hidden = false;
      const isUrgent = evalAlerts.generalPending || evalAlerts.dueItems.some(i => i.overdue);
      banner.className = `smart-alert-banner ${isUrgent ? 'urgent' : ''}`;

      const bannerTitle = evalAlerts.generalPending
        ? `Ya es hora del Mantenimiento General de los ${evalAlerts.currentMilestone.toLocaleString('es-CO')} km`
        : 'Tienes servicios preventivos próximos o vencidos según el manual';

      const bannerDesc = evalAlerts.generalPending
        ? `Tu moto marca ${formatKm(bike.odometer)} y aún no registras el servicio general de los ${evalAlerts.currentMilestone.toLocaleString('es-CO')} km. Revisa los puntos pendientes:`
        : 'Componentes que requieren atención por kilometraje o tiempo transcurrido:';

      const chipsHtml = evalAlerts.dueItems.map(item => {
        const statusTxt = item.remainingKm <= 0
          ? `Vencido (${formatKm(Math.abs(item.remainingKm))})`
          : item.overdueByTime
            ? 'Vencido por tiempo (+6 meses)'
            : `Faltan ${formatKm(item.remainingKm)}`;
        return `<span class="alert-item-chip"><strong>${escapeHtml(item.title)}</strong> · ${statusTxt}</span>`;
      }).join('');

      banner.innerHTML = `
        <div class="smart-alert-header">
          <div>
            <span class="status-badge ${isUrgent ? 'status-cancelado' : 'status-pausa'}">ALERTA DE MANTENIMIENTO PREVENTIVO</span>
            <h2 class="smart-alert-title">${escapeHtml(bannerTitle)}</h2>
            <p class="list-card-desc">${escapeHtml(bannerDesc)}</p>
          </div>
          <button type="button" class="new-page compact-add-btn" id="btnRegisterFromAlert">
            Registrar mantenimiento ahora
          </button>
        </div>
        <div class="smart-alert-chips">${chipsHtml}</div>
      `;
    } else {
      banner.hidden = true;
    }

    document.getElementById('dashboardStats').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">KILOMETRAJE ACTUAL</div>
        <div class="stat-value">${formatKm(bike.odometer)}</div>
        <div class="stat-sub">Odómetro registrado</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">PRÓXIMO ACEITE</div>
        <div class="stat-value">${evalAlerts.oil.remaining >= 0 ? formatKm(evalAlerts.oil.remaining) : 'Vencido'}</div>
        <div class="stat-sub">Meta: ${formatKm(evalAlerts.oil.nextOilTarget)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">DURACIÓN POR TANQUE</div>
        <div class="stat-value">${fuel.avgCycleKm ? formatKm(fuel.avgCycleKm) : '—'}</div>
        <div class="stat-sub">${fuel.avgCycleDays ? 'Promedio: ' + fuel.avgCycleDays + ' días' : 'Registra 2 tanqueadas'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">INVERSIÓN TALLER/DOCS</div>
        <div class="stat-value">${formatMoney(totals.generalBudgetTotal)}</div>
        <div class="stat-sub">Gasolina se calcula aparte</div>
      </div>
    `;

    const rtmBadgeClass = rtm.status === 'optimo'
      ? 'status-finalizado'
      : rtm.status === 'vencido'
        ? 'status-cancelado'
        : 'status-pausa';

    document.getElementById('rtmStatusCard').innerHTML = `
      <div class="progress-top">
        <span><strong>Revisión Técnico-Mecánica</strong></span>
        <span class="status-badge ${rtmBadgeClass}">${escapeHtml(rtm.badge)}</span>
      </div>
      <div style="font-family: Georgia, serif; font-size: 15px; color: var(--ink); margin-bottom: 4px;">${escapeHtml(rtm.title)}</div>
      <p class="muted-hint" style="margin: 0; line-height: 1.5;">${escapeHtml(rtm.detail)}</p>
      ${!rtm.hasDate ? `<div style="margin-top: 8px;"><button type="button" class="file-action" data-go-config="mis_datos">Ingresar fecha de matrícula</button></div>` : ''}
    `;

    const oil = evalAlerts.oil;
    let barClass = '';
    let oilBadge = `<span class="status-badge status-finalizado">Óptimo (${oil.pct}% usado)</span>`;
    if (oil.remaining <= 0) {
      barClass = 'danger';
      oilBadge = `<span class="status-badge status-cancelado">Cambio vencido (${formatKm(Math.abs(oil.remaining))})</span>`;
    } else if (oil.remaining <= 350) {
      barClass = 'warn';
      oilBadge = `<span class="status-badge status-pausa">Próximo (faltan ${formatKm(oil.remaining)})</span>`;
    }

    document.getElementById('oilHealthCard').innerHTML = `
      <div class="progress-top">
        <span><strong>Aceite de motor</strong> · Último: ${formatKm(oil.lastOilKm)}</span>
        ${oilBadge}
      </div>
      <div class="progress-track" style="margin: 10px 0 8px;">
        <div class="progress-fill ${barClass}" style="width: ${oil.pct}%"></div>
      </div>
      <div class="muted-hint">Intervalo configurado: cada ${formatKm(bike.oilIntervalKm || 3000)}</div>
    `;

    const listAlerts = [];
    bike.documents.forEach(doc => {
      const days = daysUntil(doc.expiryDate);
      if (days !== null && days <= 45) {
        listAlerts.push({
          title: doc.customTitle || doc.type,
          detail: days < 0
            ? `Venció hace ${Math.abs(days)} días (${doc.expiryDate})`
            : `Vence en ${days} días (${doc.expiryDate})`,
          urgent: days <= 10,
          action: () => { currentView = 'configuracion'; configTab = 'documentos'; renderApp(); }
        });
      }
    });

    evalAlerts.dueItems.forEach(it => {
      listAlerts.push({
        title: it.title,
        detail: `${it.note} · ${it.remainingKm <= 0 ? 'Vencido por ' + formatKm(Math.abs(it.remainingKm)) : 'Faltan ' + formatKm(it.remainingKm)}`,
        urgent: it.overdue,
        action: () => { currentView = 'mantenimiento'; renderApp(); }
      });
    });

    const alertsBox = document.getElementById('upcomingAlertsList');
    document.getElementById('alertsCounterHint').textContent = listAlerts.length ? `${listAlerts.length} recordatorio(s)` : 'Todo al día';

    if (!listAlerts.length) {
      alertsBox.innerHTML = `<div class="empty-state-box">No tienes mantenimientos pendientes ni documentos próximos a vencer.</div>`;
    } else {
      alertsBox.innerHTML = listAlerts.map((a, idx) => `
        <div class="list-card" style="cursor: pointer;" data-alert-idx="${idx}">
          <div class="list-card-header" style="margin-bottom: 0;">
            <div>
              <h3 class="list-card-title">${escapeHtml(a.title)}</h3>
              <p class="list-card-desc">${escapeHtml(a.detail)}</p>
            </div>
            <span class="status-badge ${a.urgent ? 'status-cancelado' : 'status-pausa'}">${a.urgent ? 'Atención' : 'Próximo'}</span>
          </div>
        </div>
      `).join('');

      alertsBox.querySelectorAll('[data-alert-idx]').forEach(el => {
        el.addEventListener('click', () => {
          const idx = Number(el.dataset.alertIdx);
          if (listAlerts[idx]?.action) listAlerts[idx].action();
        });
      });
    }

    document.getElementById('tileCountMaint').textContent = bike.invoices.length;
    document.getElementById('tileCountFuel').textContent = bike.fuelLogs.length;
  }

  function renderMantenimiento(bike) {
    const totals = getMaintenanceTotals(bike);
    document.getElementById('maintenanceStatsStrip').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">SERVICIOS / FACTURAS</div>
        <div class="stat-value">${totals.invoicesCount}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">TAREAS EJECUTADAS</div>
        <div class="stat-value">${totals.totalItems}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">INVERSIÓN EN TALLER</div>
        <div class="stat-value">${formatMoney(totals.maintSpent)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">BALANCE GENERAL (+DOCS)</div>
        <div class="stat-value">${formatMoney(totals.generalBudgetTotal)}</div>
        <div class="stat-sub">Gasolina se calcula aparte</div>
      </div>
    `;

    const filterSelect = document.getElementById('maintFilterSelect');
    if (filterSelect) filterSelect.value = maintFilter;

    const container = document.getElementById('invoicesListContainer');
    const sorted = [...bike.invoices].sort((a, b) => b.km - a.km || b.date.localeCompare(a.date));

    const filtered = sorted.filter(inv => {
      if (maintFilter === 'todos') return true;
      return inv.items.some(it => it.category === maintFilter);
    });

    if (!filtered.length) {
      container.innerHTML = `<div class="empty-state-box">No hay registros en esta categoría. Pulsa "+ Registrar mantenimiento" para anotar un servicio general o factura.</div>`;
      return;
    }

    container.innerHTML = filtered.map(inv => {
      const displayTotal = Number(inv.totalCost) || inv.items.reduce((s, it) => s + (Number(it.cost) || 0), 0);
      const isGeneral = inv.items.some(it => it.category === 'general');

      return `
        <article class="list-card">
          <div class="list-card-header">
            <div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
                <span class="cat-badge">${escapeHtml(inv.date)} · A LOS ${formatKm(inv.km)}</span>
                ${isGeneral ? `<span class="status-badge status-finalizado">Mantenimiento General</span>` : ''}
              </div>
              <h3 class="list-card-title" style="margin-top: 6px;">${escapeHtml(inv.workshop || (isGeneral ? 'Mantenimiento General' : 'Servicio técnico'))}</h3>
              ${inv.notes ? `<p class="list-card-desc">${escapeHtml(inv.notes)}</p>` : ''}
            </div>
            <div style="text-align: right;">
              <div style="font-family: Georgia, serif; font-size: 18px; color: var(--accent-ink);">${formatMoney(displayTotal)}</div>
              <button type="button" class="delete-button" data-delete-invoice="${inv.id}">Eliminar</button>
            </div>
          </div>

          ${inv.items.map(it => {
            const nextInfo = it.nextKm
              ? `Próximo a los ${formatKm(it.nextKm)}`
              : 'Completado';
            return `
              <div class="invoice-item-row">
                <div>
                  <span class="status-badge status-emision" style="margin-right: 6px;">${escapeHtml(MAINT_CATEGORIES[it.category] || it.category)}</span>
                  <strong>${escapeHtml(it.description)}</strong>
                  <div class="muted-hint" style="margin-top: 2px;">${escapeHtml(nextInfo)}</div>
                </div>
                ${it.cost ? `<strong>${formatMoney(it.cost)}</strong>` : '<span class="muted-hint">Incluido</span>'}
              </div>
            `;
          }).join('')}
        </article>
      `;
    }).join('');
  }

  function renderGasolina(bike) {
    const fuel = getFuelAnalytics(bike);

    document.getElementById('fuelStatsStrip').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">TANQUEADAS</div>
        <div class="stat-value">${fuel.totalCount}</div>
        <div class="stat-sub">Registros guardados</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">DURACIÓN EN TIEMPO</div>
        <div class="stat-value">${fuel.avgCycleDays !== null ? fuel.avgCycleDays + ' días' : '—'}</div>
        <div class="stat-sub">${fuel.lastCycleDays !== null ? 'Última duró: ' + fuel.lastCycleDays + ' días' : 'Entre tanqueadas'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">DURACIÓN EN KM</div>
        <div class="stat-value">${fuel.avgCycleKm ? formatKm(fuel.avgCycleKm) : '—'}</div>
        <div class="stat-sub">${fuel.lastCycleKm ? 'Última: ' + formatKm(fuel.lastCycleKm) : 'Registra 2 tanqueadas'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">GASTO GASOLINA (APARTE)</div>
        <div class="stat-value">${formatMoney(fuel.totalFuelSpent)}</div>
        <div class="stat-sub">${fuel.pricedCount} de ${fuel.totalCount} con precio</div>
      </div>
    `;

    const container = document.getElementById('fuelLogsContainer');
    if (!fuel.logsNewestFirst.length) {
      container.innerHTML = `<div class="empty-state-box">Aún no hay tanqueadas registradas. Anota la fecha y kilometraje al tanquear para calcular cuántos días y kilómetros te dura cada carga.</div>`;
      return;
    }

    container.innerHTML = fuel.logsNewestFirst.map(entry => {
      let cycleText = '';
      if (entry.deltaKm || entry.deltaDays !== null) {
        const parts = [];
        if (entry.deltaKm) parts.push(`${formatKm(entry.deltaKm)}`);
        if (entry.deltaDays !== null) parts.push(`${entry.deltaDays} día(s)`);
        cycleText = `<span class="status-badge status-finalizado">Duró ${parts.join(' · ')} (desde ${escapeHtml(entry.prevDate)})</span>`;
      } else {
        cycleText = `<span class="status-badge status-emision">Punto de partida para medir siguiente ciclo</span>`;
      }

      const costLabel = entry.cost !== null && entry.cost > 0
        ? formatMoney(entry.cost)
        : '<span class="muted-hint">Sin precio</span>';

      return `
        <article class="list-card">
          <div class="list-card-header" style="margin-bottom: 0;">
            <div>
              <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 6px;">
                <span class="cat-badge">${escapeHtml(entry.date)}</span>
                <span class="status-badge status-pausa">Tanque al ~${entry.level}% · ${entry.fullTank === 'full' ? 'Lleno' : 'Parcial'}</span>
                ${cycleText}
              </div>
              <h3 class="list-card-title">Odómetro: ${formatKm(entry.km)}</h3>
              ${entry.notes ? `<p class="list-card-desc">${escapeHtml(entry.notes)}</p>` : ''}
            </div>
            <div style="text-align: right;">
              <div style="font-family: Georgia, serif; font-size: 16px;">${costLabel}</div>
              <button type="button" class="delete-button" data-delete-fuel="${entry.id}">Eliminar</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  /* ==================== SOBRE TU MOTO (TABLAS + MANUAL DIDÁCTICO + BUSCADOR) ==================== */

  function renderSobreTuMoto(bike) {
    document.querySelectorAll('#sobreMotoTabs .pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.sobreTab === sobreTab);
    });
    document.querySelectorAll('.sobre-tab-panel').forEach(panel => {
      panel.hidden = panel.id !== `sobreTab-${sobreTab}`;
    });

    const fichaContainer = document.getElementById('fichaTecnicaTablesContainer');
    const fichaObj = bike.fichaTecnica || buildFichaTablesFromLegacyManual(bike.manual);
    fichaContainer.innerHTML = Object.entries(fichaObj).map(([sectionName, rows]) => `
      <div class="spec-table-card">
        <div class="spec-table-header">${escapeHtml(sectionName)}</div>
        <table class="yamaha-spec-table">
          <tbody>
            ${(rows || []).map(r => `
              <tr>
                <th>${escapeHtml(r.especificacion || r.titulo || '')}</th>
                <td>${escapeHtml(r.detalle || r.valor || '')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `).join('');

    const manualSections = (bike.manualAdicionales && bike.manualAdicionales.length)
      ? bike.manualAdicionales
      : DEFAULT_MANUAL_SECTIONS;

    const q = manualSearchQuery.trim().toLowerCase();
    const clearManualBtn = document.getElementById('btnClearManualSearch');
    const manualSummary = document.getElementById('manualSearchSummary');
    if (clearManualBtn) clearManualBtn.hidden = !q;

    const filteredSections = manualSections.map(sec => {
      if (!q) return sec;
      const catMatch = sec.categoria.toLowerCase().includes(q);
      const matchingItems = sec.items.filter(it =>
        catMatch ||
        it.titulo.toLowerCase().includes(q) ||
        it.explicacion.toLowerCase().includes(q)
      );
      return { ...sec, items: matchingItems };
    }).filter(sec => sec.items.length > 0);

    if (manualSummary) {
      manualSummary.textContent = q
        ? `${filteredSections.reduce((s, c) => s + c.items.length, 0)} resultado(s) en el manual para "${manualSearchQuery.trim()}"`
        : 'Explora por sección del manual o busca piezas, testigos y torques.';
    }

    const adicionalesContainer = document.getElementById('manualAdicionalesContainer');
    if (!filteredSections.length) {
      adicionalesContainer.innerHTML = `<div class="empty-state-box">No se encontraron temas en el manual que coincidan con tu búsqueda.</div>`;
    } else {
      adicionalesContainer.innerHTML = filteredSections.map(sec => `
        <article class="list-card">
          <div class="list-card-header">
            <div>
              <span class="cat-badge">MANUAL DE PROPIETARIO · SECCIÓN ILUSTRADA</span>
              <h3 class="list-card-title" style="margin-top: 6px; font-size: 19px;">${escapeHtml(sec.categoria)}</h3>
            </div>
          </div>

          ${renderOfficialDiagramSvg(sec.diagrama_id, bike)}

          <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 12px;">
            ${sec.items.map(it => `
              <div class="invoice-item-row" style="flex-direction: column; align-items: flex-start; padding: 12px 14px;">
                <strong style="font-size: 13px; color: var(--ink);">${escapeHtml(it.titulo)}</strong>
                <p class="list-card-desc" style="margin-top: 5px; color: var(--ink-soft);">${escapeHtml(it.explicacion)}</p>
              </div>
            `).join('')}
          </div>
        </article>
      `).join('');
    }

    const categories = ['Todas', ...new Set(bike.disassembly.map(d => d.categoria))];
    if (!categories.includes(disassemblyCategoryFilter)) {
      disassemblyCategoryFilter = 'Todas';
    }

    document.getElementById('disassemblyFilterPills').innerHTML = categories.map(cat => `
      <button type="button" class="pill-btn ${cat === disassemblyCategoryFilter ? 'active' : ''}" data-dis-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>
    `).join('');

    const filteredDis = disassemblyCategoryFilter === 'Todas'
      ? bike.disassembly
      : bike.disassembly.filter(d => d.categoria === disassemblyCategoryFilter);

    const disContainer = document.getElementById('disassemblyGuidesContainer');
    if (!filteredDis.length) {
      disContainer.innerHTML = `<div class="empty-state-box">No hay guías de desmontaje en este apartado.</div>`;
    } else {
      disContainer.innerHTML = filteredDis.map(guide => `
        <article class="list-card">
          <div class="list-card-header">
            <div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
                <span class="cat-badge">${escapeHtml(guide.categoria)}</span>
                <span class="status-badge status-emision">Herramientas: ${escapeHtml(guide.herramientas)}</span>
              </div>
              <h3 class="list-card-title">${escapeHtml(guide.titulo)}</h3>
            </div>
            <button type="button" class="delete-button" data-delete-dis="${guide.id}">Eliminar</button>
          </div>
          <ol class="step-list">
            ${guide.pasos.map(step => `<li>${escapeHtml(step.replace(/^\d+[\.\)]\s*/, ''))}</li>`).join('')}
          </ol>
        </article>
      `).join('');
    }

    const tipsList = document.getElementById('communityTipsList');
    if (!bike.tips.length) {
      tipsList.innerHTML = `<div class="empty-state-box">No hay recomendaciones registradas todavía.</div>`;
    } else {
      tipsList.innerHTML = bike.tips.map(tip => `
        <article class="list-card">
          <div class="list-card-header" style="margin-bottom: 0;">
            <div>
              <span class="status-badge status-finalizado" style="margin-bottom: 6px;">${escapeHtml(tip.consenso || 'Verificado')}</span>
              <h3 class="list-card-title">${escapeHtml(tip.titulo)}</h3>
              <p class="list-card-desc">${escapeHtml(tip.detalle)}</p>
            </div>
            <button type="button" class="delete-button" data-delete-tip="${tip.id}">×</button>
          </div>
        </article>
      `).join('');
    }
  }

  /* ==================== CONFIGURACIÓN ==================== */

  function renderConfiguracion(bike) {
    document.querySelectorAll('#configTabs .pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.configTab === configTab);
    });
    document.querySelectorAll('.config-tab-panel').forEach(panel => {
      panel.hidden = panel.id !== `configTab-${configTab}`;
    });

    const p = bike.privateData || {};
    const fields = [
      ['privOwnerName', p.ownerName],
      ['privOwnerId', p.ownerId],
      ['privPlate', p.plate],
      ['privColor', p.color],
      ['privChassis', p.chassis],
      ['privEngine', p.engine],
      ['privPurchaseDate', p.purchaseDate],
      ['privEmergency', p.emergency],
      ['privNotes', p.notes]
    ];

    fields.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = val || '';
      if (el.tagName === 'INPUT' && el.type !== 'date') {
        el.type = maskPrivateData && val ? 'password' : 'text';
      }
    });

    const maskBtn = document.getElementById('btnTogglePrivacyMask');
    if (maskBtn) {
      maskBtn.textContent = maskPrivateData ? 'Mostrar datos' : 'Ocultar datos';
    }

    const docContainer = document.getElementById('documentsListContainer');
    if (!bike.documents.length) {
      docContainer.innerHTML = `<div class="empty-state-box">No has agregado SOAT, impuestos ni pólizas todavía.</div>`;
    } else {
      const sorted = [...bike.documents].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
      docContainer.innerHTML = sorted.map(doc => {
        const days = daysUntil(doc.expiryDate);
        let badge = `<span class="status-badge status-finalizado">Vigente (${days} días)</span>`;
        if (days < 0) {
          badge = `<span class="status-badge status-cancelado">Vencido hace ${Math.abs(days)} días</span>`;
        } else if (days <= 30) {
          badge = `<span class="status-badge status-pausa">Vence en ${days} días</span>`;
        }

        return `
          <article class="list-card">
            <div class="list-card-header" style="margin-bottom: 0;">
              <div>
                <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 6px;">
                  <span class="cat-badge">${escapeHtml(doc.type)}</span>
                  ${badge}
                </div>
                <h3 class="list-card-title">${escapeHtml(doc.customTitle || doc.type)}</h3>
                <p class="list-card-desc">
                  Vencimiento: <strong>${escapeHtml(doc.expiryDate)}</strong>
                  ${doc.issueDate ? ` · Expedido: ${escapeHtml(doc.issueDate)}` : ''}
                  ${doc.cost ? ` · Valor: ${formatMoney(doc.cost)}` : ''}
                </p>
              </div>
              <button type="button" class="delete-button" data-delete-doc="${doc.id}">Eliminar</button>
            </div>
          </article>
        `;
      }).join('');
    }

    const bikesListEl = document.getElementById('configBikesList');
    bikesListEl.innerHTML = state.bikes.map(b => {
      const isCurrent = b.id === bike.id;
      return `
        <div class="invoice-item-row">
          <div>
            <strong>${escapeHtml(b.marca)} ${escapeHtml(b.modelo)} (${escapeHtml(b.anio || 'N/A')})</strong>
            <div class="muted-hint">Odómetro: ${formatKm(b.odometer)}</div>
          </div>
          ${isCurrent
            ? `<span class="status-badge status-finalizado">Activa</span>`
            : `<button type="button" class="file-action" data-switch-bike="${b.id}">Seleccionar</button>`}
        </div>
      `;
    }).join('');
  }

  /* ==================== CONSTRUCTOR DE MANTENIMIENTO (GENERAL E INDIVIDUAL) ==================== */

  function renderGeneralChecklistBuilder(bike) {
    const odo = Number(bike.odometer) || 0;
    const container = document.getElementById('generalChecklistItems');
    const tasks = getBikeGeneralTasks(bike);

    container.innerHTML = tasks.map(task => {
      const { lastKm } = getLastServiceKmForCategories(bike, [task.category]);
      const isDue = (odo - lastKm) >= task.intervalKm || task.defaultChecked;
      return `
        <label class="checklist-option">
          <input type="checkbox" class="gen-task-chk"
            data-cat="${task.category}"
            data-label="${escapeHtml(task.label)}"
            data-interval="${task.intervalKm}"
            ${isDue ? 'checked' : ''} />
          <span>${escapeHtml(task.label)}</span>
        </label>
      `;
    }).join('');
  }

  function addInvoiceItemRow(prefill = {}) {
    const builder = document.getElementById('invoiceItemsBuilder');
    const row = document.createElement('div');
    row.className = 'builder-item-card';

    const catOptions = Object.entries(MAINT_CATEGORIES)
      .filter(([k]) => k !== 'general')
      .map(([k, label]) => `<option value="${k}" ${prefill.category === k ? 'selected' : ''}>${label}</option>`)
      .join('');

    row.innerHTML = `
      <div class="two-cols" style="margin-bottom: 6px;">
        <div>
          <label style="margin-top: 0;">Tipo de arreglo</label>
          <select class="tag-filter inv-item-cat" style="height: 35px;">${catOptions}</select>
        </div>
        <div>
          <label style="margin-top: 0;">Costo ($)</label>
          <input type="text" inputmode="numeric" class="inv-item-cost" placeholder="Ej. 45000" value="${prefill.cost || ''}" />
        </div>
      </div>
      <div class="two-cols">
        <div>
          <label style="margin-top: 0;">Descripción de lo realizado</label>
          <input type="text" class="inv-item-desc" placeholder="Ej. Cambio aceite 10W-40" value="${escapeHtml(prefill.description || '')}" />
        </div>
        <div>
          <label style="margin-top: 0;">Próximo cambio en (km opcional)</label>
          <input type="text" inputmode="numeric" class="inv-item-interval" placeholder="Ej. 3000" value="${prefill.interval || ''}" />
        </div>
      </div>
      <div style="text-align: right; margin-top: 6px;">
        <button type="button" class="delete-button btn-remove-inv-item">Quitar ítem</button>
      </div>
    `;

    builder.appendChild(row);
    updateInvoiceLiveTotal();
  }

  function toggleInvoiceModeUI() {
    const mode = document.getElementById('invServiceMode').value;
    const genPanel = document.getElementById('generalChecklistPanel');
    const indPanel = document.getElementById('individualItemsPanel');

    if (mode === 'general') {
      genPanel.hidden = false;
      indPanel.hidden = true;
    } else {
      genPanel.hidden = true;
      indPanel.hidden = false;
      if (!document.querySelector('#invoiceItemsBuilder .builder-item-card')) {
        addInvoiceItemRow({ category: 'aceite', interval: getActiveBike()?.oilIntervalKm || 3000 });
      }
    }
    updateInvoiceLiveTotal();
  }

  function updateInvoiceLiveTotal() {
    const mode = document.getElementById('invServiceMode')?.value || 'general';
    let total = 0;
    if (mode === 'general') {
      total = parseNumericInput(document.getElementById('generalTotalCost')?.value);
    } else {
      document.querySelectorAll('#invoiceItemsBuilder .inv-item-cost').forEach(inp => {
        total += parseNumericInput(inp.value);
      });
    }
    document.getElementById('invLiveTotal').textContent = `Total: ${formatMoney(total)}`;
  }

  /* ==================== SUBIDA Y COMPRESIÓN DE FOTO DE PERFIL ==================== */

  function handleAvatarUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        state.userProfile.avatar = canvas.toDataURL('image/jpeg', 0.82);
        saveState('● Foto de perfil actualizada');
        renderUserProfileHeader();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  /* ==================== EVENTOS ==================== */

  function bindEvents() {
    document.getElementById('btnToggleTheme').addEventListener('click', toggleTheme);

    document.getElementById('btnTopbarProfile').addEventListener('click', () => {
      if (!getActiveBike()) return;
      currentView = 'configuracion';
      configTab = 'mis_datos';
      renderApp();
    });

    ['promptBrand', 'promptModel', 'promptYear', 'promptOdometer'].forEach(id => {
      document.getElementById(id).addEventListener('input', refreshPromptPreview);
    });

    document.getElementById('btnCopyAiPrompt').addEventListener('click', async () => {
      const text = document.getElementById('aiPromptPreview').value;
      try {
        await navigator.clipboard.writeText(text);
        const btn = document.getElementById('btnCopyAiPrompt');
        btn.textContent = 'Prompt copiado';
        setTimeout(() => { btn.textContent = 'Copiar Prompt para IA'; }, 2000);
      } catch {
        document.getElementById('aiPromptPreview').select();
        document.execCommand('copy');
      }
    });

    document.getElementById('btnLoadJsonFile').addEventListener('click', () => {
      document.getElementById('motoJsonFileInput').click();
    });

    document.getElementById('motoJsonFileInput').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        document.getElementById('motoJsonInput').value = ev.target.result;
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btnClearJsonInput').addEventListener('click', () => {
      document.getElementById('motoJsonInput').value = '';
      document.getElementById('jsonImportFeedback').textContent = '';
    });

    document.getElementById('btnImportMotoJson').addEventListener('click', () => {
      importMotoFromJsonText(document.getElementById('motoJsonInput').value);
    });

    document.getElementById('btnOpenNewBike').addEventListener('click', () => {
      currentView = 'nueva_moto';
      renderApp();
    });

    document.getElementById('btnConfigAddBike').addEventListener('click', () => {
      currentView = 'nueva_moto';
      renderApp();
    });

    document.getElementById('btnCancelOnboarding').addEventListener('click', () => {
      currentView = 'resumen';
      renderApp();
    });

    document.getElementById('bikeSelector').addEventListener('change', e => {
      state.activeBikeId = e.target.value;
      if (currentView === 'nueva_moto') currentView = 'resumen';
      saveState('● Moto seleccionada');
      renderApp();
    });

    document.getElementById('maintFilterSelect').addEventListener('change', e => {
      maintFilter = e.target.value;
      renderMantenimiento(getActiveBike());
    });

    document.getElementById('manualSearchInput').addEventListener('input', e => {
      manualSearchQuery = e.target.value;
      renderSobreTuMoto(getActiveBike());
    });

    document.getElementById('btnClearManualSearch').addEventListener('click', () => {
      manualSearchQuery = '';
      document.getElementById('manualSearchInput').value = '';
      renderSobreTuMoto(getActiveBike());
    });

    document.getElementById('btnUploadAvatar').addEventListener('click', () => {
      document.getElementById('avatarFileInput').click();
    });

    document.getElementById('avatarFileInput').addEventListener('change', e => {
      handleAvatarUpload(e.target.files?.[0]);
      e.target.value = '';
    });

    document.getElementById('btnRemoveAvatar').addEventListener('click', () => {
      state.userProfile.avatar = '';
      saveState('● Foto eliminada');
      renderUserProfileHeader();
    });

    document.getElementById('invServiceMode').addEventListener('change', toggleInvoiceModeUI);
    document.getElementById('generalTotalCost').addEventListener('input', updateInvoiceLiveTotal);
    document.getElementById('invoiceItemsBuilder').addEventListener('input', updateInvoiceLiveTotal);

    document.addEventListener('click', e => {
      const viewBtn = e.target.closest('[data-view]');
      if (viewBtn && getActiveBike()) {
        currentView = viewBtn.dataset.view;
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      const jumpBtn = e.target.closest('[data-jump]');
      if (jumpBtn && getActiveBike()) {
        currentView = jumpBtn.dataset.jump;
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      const goConfigBtn = e.target.closest('[data-go-config]');
      if (goConfigBtn && getActiveBike()) {
        currentView = 'configuracion';
        configTab = goConfigBtn.dataset.goConfig;
        renderApp();
      }

      const sobreTabBtn = e.target.closest('[data-sobre-tab]');
      if (sobreTabBtn) {
        sobreTab = sobreTabBtn.dataset.sobreTab;
        renderSobreTuMoto(getActiveBike());
      }

      const configTabBtn = e.target.closest('[data-config-tab]');
      if (configTabBtn) {
        configTab = configTabBtn.dataset.configTab;
        renderConfiguracion(getActiveBike());
      }

      const switchBikeBtn = e.target.closest('[data-switch-bike]');
      if (switchBikeBtn) {
        state.activeBikeId = switchBikeBtn.dataset.switchBike;
        saveState('● Moto cambiada');
        renderApp();
      }

      if (e.target.closest('#btnRegisterFromAlert')) {
        openMaintenanceModal('general');
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        document.getElementById(closeModalBtn.dataset.closeModal).hidden = true;
      }

      const disPill = e.target.closest('[data-dis-cat]');
      if (disPill) {
        disassemblyCategoryFilter = disPill.dataset.disCat;
        renderSobreTuMoto(getActiveBike());
      }

      const delInv = e.target.closest('[data-delete-invoice]');
      if (delInv && confirm('¿Eliminar este registro de mantenimiento?')) {
        const bike = getActiveBike();
        bike.invoices = bike.invoices.filter(i => i.id !== delInv.dataset.deleteInvoice);
        saveState('● Registro eliminado');
        renderApp();
      }

      const delFuel = e.target.closest('[data-delete-fuel]');
      if (delFuel && confirm('¿Eliminar este registro de gasolina?')) {
        const bike = getActiveBike();
        bike.fuelLogs = bike.fuelLogs.filter(f => f.id !== delFuel.dataset.deleteFuel);
        saveState('● Tanqueada eliminada');
        renderApp();
      }

      const delDoc = e.target.closest('[data-delete-doc]');
      if (delDoc && confirm('¿Eliminar este documento?')) {
        const bike = getActiveBike();
        bike.documents = bike.documents.filter(d => d.id !== delDoc.dataset.deleteDoc);
        saveState('● Documento eliminado');
        renderApp();
      }

      const delDis = e.target.closest('[data-delete-dis]');
      if (delDis && confirm('¿Eliminar esta guía de desmontaje?')) {
        const bike = getActiveBike();
        bike.disassembly = bike.disassembly.filter(d => d.id !== delDis.dataset.deleteDis);
        saveState('● Guía eliminada');
        renderApp();
      }

      const delTip = e.target.closest('[data-delete-tip]');
      if (delTip) {
        const bike = getActiveBike();
        bike.tips = bike.tips.filter(t => t.id !== delTip.dataset.deleteTip);
        saveState('● Nota eliminada');
        renderSobreTuMoto(bike);
      }

      if (e.target.closest('.btn-remove-inv-item')) {
        const rows = document.querySelectorAll('#invoiceItemsBuilder .builder-item-card');
        if (rows.length > 1) {
          e.target.closest('.builder-item-card').remove();
          updateInvoiceLiveTotal();
        }
      }
    });

    document.getElementById('btnQuickOdometer').addEventListener('click', () => {
      const bike = getActiveBike();
      if (!bike) return;
      document.getElementById('inputNewOdometer').value = bike.odometer;
      document.getElementById('odometerCurrentHint').textContent = `Kilometraje anterior: ${formatKm(bike.odometer)}`;
      document.getElementById('modalOdometer').hidden = false;
    });

    document.getElementById('formOdometer').addEventListener('submit', e => {
      e.preventDefault();
      const bike = getActiveBike();
      bike.odometer = parseNumericInput(document.getElementById('inputNewOdometer').value);
      saveState('● Kilometraje actualizado');
      document.getElementById('modalOdometer').hidden = true;
      renderApp();
    });

    function openMaintenanceModal(defaultMode = 'general') {
      const bike = getActiveBike();
      document.getElementById('invDate').value = todayISO();
      document.getElementById('invKm').value = bike.odometer;
      document.getElementById('invServiceMode').value = defaultMode;
      document.getElementById('invWorkshop').value = '';
      document.getElementById('invNotes').value = '';
      document.getElementById('generalTotalCost').value = '';
      document.getElementById('invoiceItemsBuilder').innerHTML = '';
      renderGeneralChecklistBuilder(bike);
      toggleInvoiceModeUI();
      document.getElementById('modalInvoice').hidden = false;
    }

    document.getElementById('btnOpenInvoiceModal').addEventListener('click', () => {
      openMaintenanceModal('general');
    });

    document.getElementById('btnAddInvoiceItem').addEventListener('click', () => {
      addInvoiceItemRow({ category: 'frenos' });
    });

    document.getElementById('formInvoice').addEventListener('submit', e => {
      e.preventDefault();
      const bike = getActiveBike();
      const date = document.getElementById('invDate').value || todayISO();
      const km = parseNumericInput(document.getElementById('invKm').value);
      const mode = document.getElementById('invServiceMode').value;
      const workshop = document.getElementById('invWorkshop').value.trim();
      const notes = document.getElementById('invNotes').value.trim();

      const items = [];
      let totalCost = 0;

      if (mode === 'general') {
        totalCost = parseNumericInput(document.getElementById('generalTotalCost').value);
        items.push({
          category: 'general',
          cost: totalCost,
          description: `Mantenimiento General (${formatKm(km)})`,
          interval: 5000,
          nextKm: km + 5000
        });

        document.querySelectorAll('#generalChecklistItems .gen-task-chk:checked').forEach(chk => {
          const cat = chk.dataset.cat;
          const desc = chk.dataset.label;
          const interval = parseNumericInput(chk.dataset.interval) || null;
          items.push({
            category: cat,
            cost: 0,
            description: desc,
            interval,
            nextKm: interval ? km + interval : null
          });
        });
      } else {
        document.querySelectorAll('#invoiceItemsBuilder .builder-item-card').forEach(card => {
          const category = card.querySelector('.inv-item-cat').value;
          const cost = parseNumericInput(card.querySelector('.inv-item-cost').value);
          const description = card.querySelector('.inv-item-desc').value.trim();
          const interval = parseNumericInput(card.querySelector('.inv-item-interval').value);
          if (description) {
            totalCost += cost;
            items.push({
              category,
              cost,
              description,
              interval: interval || null,
              nextKm: interval ? km + interval : null
            });
          }
        });
      }

      if (!items.length) return;

      bike.invoices.push({
        id: 'inv_' + Date.now(),
        date,
        km,
        workshop,
        notes,
        totalCost,
        items
      });

      if (km > bike.odometer) {
        bike.odometer = km;
      }

      saveState('● Mantenimiento guardado');
      document.getElementById('modalInvoice').hidden = true;
      renderApp();
    });

    document.getElementById('btnOpenFuelModal').addEventListener('click', () => {
      const bike = getActiveBike();
      document.getElementById('fuelDate').value = todayISO();
      document.getElementById('fuelKm').value = bike.odometer;
      document.getElementById('fuelLevel').value = '25';
      document.getElementById('fuelFullTank').value = 'full';
      document.getElementById('fuelCost').value = '';
      document.getElementById('fuelNotes').value = '';
      document.getElementById('modalFuel').hidden = false;
    });

    document.getElementById('formFuel').addEventListener('submit', e => {
      e.preventDefault();
      const bike = getActiveBike();
      const date = document.getElementById('fuelDate').value || todayISO();
      const km = parseNumericInput(document.getElementById('fuelKm').value);
      const level = Number(document.getElementById('fuelLevel').value);
      const fullTank = document.getElementById('fuelFullTank').value;
      const rawCost = document.getElementById('fuelCost').value.trim();
      const cost = rawCost ? parseNumericInput(rawCost) : null;
      const notes = document.getElementById('fuelNotes').value.trim();

      bike.fuelLogs.push({
        id: 'fuel_' + Date.now(),
        date,
        km,
        level,
        fullTank,
        cost,
        notes
      });

      if (km > bike.odometer) {
        bike.odometer = km;
      }

      saveState('● Tanqueada registrada');
      document.getElementById('modalFuel').hidden = true;
      renderApp();
    });

    document.getElementById('btnOpenDocModal').addEventListener('click', () => {
      document.getElementById('docCustomTitle').value = '';
      document.getElementById('docIssueDate').value = '';
      document.getElementById('docExpiryDate').value = '';
      document.getElementById('docCost').value = '';
      document.getElementById('modalDoc').hidden = false;
    });

    document.getElementById('formDoc').addEventListener('submit', e => {
      e.preventDefault();
      const bike = getActiveBike();
      bike.documents.push({
        id: 'doc_' + Date.now(),
        type: document.getElementById('docType').value,
        customTitle: document.getElementById('docCustomTitle').value.trim(),
        issueDate: document.getElementById('docIssueDate').value,
        expiryDate: document.getElementById('docExpiryDate').value,
        cost: parseNumericInput(document.getElementById('docCost').value)
      });
      saveState('● Documento guardado');
      document.getElementById('modalDoc').hidden = true;
      renderApp();
    });

    document.getElementById('btnOpenDisassemblyModal').addEventListener('click', () => {
      document.getElementById('disTools').value = '';
      document.getElementById('disTitle').value = '';
      document.getElementById('disSteps').value = '';
      document.getElementById('modalDisassembly').hidden = false;
    });

    document.getElementById('formDisassembly').addEventListener('submit', e => {
      e.preventDefault();
      const bike = getActiveBike();
      const pasos = document.getElementById('disSteps').value
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);

      bike.disassembly.push({
        id: 'dis_' + Date.now(),
        categoria: document.getElementById('disCategory').value,
        herramientas: document.getElementById('disTools').value.trim() || 'Herramienta básica',
        titulo: document.getElementById('disTitle').value.trim(),
        pasos
      });
      saveState('● Guía agregada');
      document.getElementById('modalDisassembly').hidden = true;
      renderApp();
    });

    document.getElementById('btnAddManualTip').addEventListener('click', () => {
      const title = prompt('Título de la recomendación o dato extra:');
      if (!title) return;
      const detail = prompt('Detalle o recomendación práctica:');
      if (!detail) return;
      const bike = getActiveBike();
      bike.tips.unshift({
        id: 'tip_' + Date.now(),
        titulo: title.trim(),
        detalle: detail.trim(),
        consenso: 'Nota personal del propietario'
      });
      saveState('● Nota agregada');
      renderSobreTuMoto(bike);
    });

    document.getElementById('privateDataForm').addEventListener('submit', e => {
      e.preventDefault();
      const bike = getActiveBike();
      state.userProfile.name = document.getElementById('userProfileName').value.trim() || 'Piloto';

      bike.privateData = {
        ownerName: document.getElementById('privOwnerName').value.trim(),
        ownerId: document.getElementById('privOwnerId').value.trim(),
        plate: document.getElementById('privPlate').value.trim().toUpperCase(),
        color: document.getElementById('privColor').value.trim(),
        chassis: document.getElementById('privChassis').value.trim().toUpperCase(),
        engine: document.getElementById('privEngine').value.trim().toUpperCase(),
        purchaseDate: document.getElementById('privPurchaseDate').value.trim(),
        emergency: document.getElementById('privEmergency').value.trim(),
        notes: document.getElementById('privNotes').value.trim()
      };
      saveState('● Mis datos guardados');
      document.getElementById('privSavedStatus').textContent = 'Guardado localmente a las ' + new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
      renderApp();
    });

    document.getElementById('btnTogglePrivacyMask').addEventListener('click', () => {
      maskPrivateData = !maskPrivateData;
      renderConfiguracion(getActiveBike());
    });

    document.getElementById('btnCopyPrivateSheet').addEventListener('click', async () => {
      const bike = getActiveBike();
      const p = bike.privateData || {};
      const text = [
        `MOTO: ${bike.marca} ${bike.modelo} (${bike.anio || 'N/A'})`,
        `Titular: ${p.ownerName || '-'}`,
        `Cédula: ${p.ownerId || '-'}`,
        `Placa: ${p.plate || '-'}`,
        `Fecha Matrícula: ${p.purchaseDate || '-'}`,
        `Chasis (VIN): ${p.chassis || '-'}`,
        `Motor: ${p.engine || '-'}`,
        `Asistencia: ${p.emergency || '-'}`
      ].join('\n');
      await navigator.clipboard.writeText(text);
      alert('Ficha copiada al portapapeles.');
    });

    document.getElementById('btnDeleteCurrentBike').addEventListener('click', () => {
      const bike = getActiveBike();
      if (!bike) return;
      if (!confirm(`¿Seguro que deseas eliminar "${bike.marca} ${bike.modelo}" y todo su historial?`)) return;
      state.bikes = state.bikes.filter(b => b.id !== bike.id);
      state.activeBikeId = state.bikes[0]?.id || null;
      currentView = 'resumen';
      saveState('● Moto eliminada');
      renderApp();
    });

    document.getElementById('btnExportBackup').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mi-moto-respaldo-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('btnImportBackup').addEventListener('click', () => {
      document.getElementById('backupFileInput').click();
    });

    document.getElementById('backupFileInput').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const restored = JSON.parse(ev.target.result);
          if (!restored || !Array.isArray(restored.bikes)) {
            throw new Error('Archivo de respaldo no válido.');
          }
          if (!restored.userProfile) {
            restored.userProfile = { name: 'Piloto', avatar: '' };
          }
          state = restored;
          currentView = 'resumen';
          saveState('● Respaldo restaurado');
          renderApp();
        } catch (err) {
          alert('No se pudo restaurar el respaldo: ' + err.message);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  bindEvents();
  renderApp();
})();
