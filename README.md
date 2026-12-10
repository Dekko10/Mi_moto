# Mi Moto — Bitácora Técnica, Mantenimiento y Manual

Aplicación web progresiva (**PWA**) diseñada para llevar el control completo de una o varias motocicletas sin depender de servidores externos. Inicia totalmente vacía y se adapta a cualquier marca, modelo y año mediante un flujo asistido por IA en formato JSON.

---

## Estructura de carpetas

```text
mi-moto/
├── index.html               # Estructura principal de la aplicación y modales
├── manifest.json            # Configuración PWA para instalación en Android/iOS
├── sw.js                    # Service Worker para funcionamiento sin conexión (offline)
├── README.md                # Documentación del proyecto
├── css/
│   └── style.css            # Estilos responsivos con soporte de Modo Claro y Modo Oscuro
├── js/
│   └── app.js               # Lógica de garaje multimoto, facturas, gasolina, alertas y almacenamiento local
└── assets/
    └── icons/
        ├── icon.svg         # Ícono vectorial de la aplicación
        ├── icon-192.png     # Ícono PWA para Android (192x192)
        └── icon-512.png     # Ícono PWA de alta resolución (512x512)
```

> **Nota técnica:** `index.html`, `manifest.json` y `sw.js` se mantienen en la raíz para que **GitHub Pages** publique el sitio directamente y el *Service Worker* tenga alcance sobre todas las subcarpetas (`css/`, `js/` y `assets/`).

---

## Características principales

1. **Garaje Multimoto e Inicio Vacío con IA (JSON):**
   - Al abrir la app por primera vez, encontrarás un generador de *prompt* donde ingresas la **marca, modelo y año** de tu moto.
   - La IA investiga el manual de usuario (presión de llantas PSI, viscosidad de aceite, bujía, batería, holgura de cadena), contrasta recomendaciones reales de propietarios y genera guías de desmontaje.
   - Pegas el JSON devuelto por la IA y la motocicleta queda configurada al instante.

2. **Privacidad y Datos Confidenciales Separados:**
   - El *prompt* de IA prohíbe solicitar cédula, titular, placa o seriales de chasis/motor.
   - Esos datos se completan manualmente en la sección **07 · Datos Privados**, se guardan únicamente en el `localStorage` de tu navegador e incluyen un botón para ocultar/mostrar valores en pantalla.

3. **Facturas de Mantenimiento con Filtros y Proyecciones:**
   - Permite registrar facturas completas con múltiples arreglos o repuestos en una misma visita al taller.
   - Cada ítem clasifica el tipo de trabajo (*Aceite, Frenos, Llantas, Kit de arrastre, Motor/Filtros, Eléctrico, Revisión general, Otro*), su costo y el intervalo en kilómetros para calcular automáticamente cuándo toca el próximo cambio.
   - Incluye barra de desgaste del aceite en el panel de **Resumen**.

4. **Control de Gasolina por Ciclos (Presupuesto Independiente):**
   - Pensado para medir cuánto rinde cada tanqueada desde un nivel de referencia (por ejemplo, cuando tanqueas al **~25%**) hasta la siguiente recarga.
   - El campo de **costo es opcional** y lleva su propio contador separado para no alterar el balance real de mantenimiento cuando anotes tanqueos sin precio.

5. **Guías de Desmontaje por Apartados:**
   - Secciones filtrables con pasos detallados y herramientas necesarias para retirar el **sillín**, **tapas laterales**, **batería y fusibles**, **filtro de aire**, etc.

6. **Documentos, Fechas Clave y Modo Oscuro:**
   - Control de vencimientos para **SOAT**, **Revisión Técnico-Mecánica**, impuestos, licencia o pólizas con alertas automáticas en el inicio.
   - Interruptor **🌙 Oscuro / ☀️ Claro** en la barra superior y exportación/importación de respaldos completos en `.json`.

---

## Cómo publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo, `mi-moto`).
2. Descomprime el archivo `.zip` y sube todo el contenido de la carpeta `mi-moto/` a la raíz de tu repositorio (`index.html` debe quedar en la raíz).
3. Ve a **Settings → Pages** en tu repositorio.
4. En **Source**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/ (root)`, y pulsa **Save**.
5. En unos segundos tendrás tu enlace activo en `https://tu-usuario.github.io/mi-moto/`.

## Cómo instalar en Android (PWA)

1. Abre tu enlace de GitHub Pages desde **Google Chrome** en Android.
2. Toca el menú de tres puntos (`⋮`) arriba a la derecha.
3. Selecciona **Agregar a la pantalla principal** o **Instalar aplicación**.
4. La app quedará instalada con su ícono en tu teléfono y funcionará incluso sin conexión a internet.
