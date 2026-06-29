# Registro de Prompts de Inteligencia Artificial - SongRate

A continuación, se detalla el uso de IA (Opencode / DeepSeek) durante el desarrollo del proyecto, evidenciando el proceso iterativo y el pensamiento crítico aplicado para cumplir con la rúbrica.

## 1. Generación Base de la Aplicación (CRUD + Minijuego)
**Prompt principal utilizado:**
> "Actúa como un desarrollador Front-End experto en React y auditor de ciberseguridad. Necesito que desarrolles el código completo para una SPA llamada 'SongRate'... Implementa CRUD Completo (Crear, Leer, Actualizar, Eliminar). Al montar la app verifica Local Storage, si está vacío consume `https://jsonplaceholder.typicode.com/posts?_limit=6`. Implementa desarrollo seguro con `sanitizeInput()`. Usa Bootstrap 5 con un modo oscuro. Agrega un minijuego integrado estilo Guitar Hero Lite usando estados de React."

**¿Para qué se usó y cómo se aplicó?**
Usé este prompt inicial para establecer toda la arquitectura base de la página en un solo archivo `App.js`. Con esto logré levantar de una sola vez la lógica del CRUD, la conexión a la API de respaldo, la persistencia en Local Storage y el motor básico del minijuego musical.

## 2. Mejora de UI/UX (Layout y Estilo Neon Arcade)
**Prompt utilizado:**
> "Reestructura el layout de la SPA 'SongRate' para aprovechar al máximo los espacios vacíos laterales en pantallas anchas, manteniendo el diseño Maximalista Neon Arcade. Divide la interfaz en 3 columnas responsivas (col-lg-3, col-lg-6, col-lg-3). En la izquierda crea un Panel de Estadísticas y Perfil. En la derecha crea un Top Hits y un Ecualizador CSS animado."

**¿Para qué se usó y cómo se aplicó?**
Usé este prompt porque la interfaz original dejaba demasiados espacios muertos a los lados. Le pedí a la IA que aplicara el sistema de grillas de Bootstrap para crear un dashboard completo de 3 columnas, dándole un estilo mucho más inmersivo ("Maximalista") sin romper la lógica que ya funcionaba.

## 3. Refinamiento de Diseño Interno y Lógica de Colisión (Hitboxes)
**Prompt utilizado:**
> "Necesito aplicar correcciones críticas a mi SPA. 1. Falta de Padding: El texto dentro de las tarjetas colapsa con los bordes, agrega la clase `p-3`. 2. Imágenes Automáticas: Asigna una imagen aleatoria (picsum.photos) a cada reseña. 3. Hitboxes: Arregla la lógica de colisión de las notas en el minijuego separando los rangos de tolerancia en 'Perfect', 'Bien' y 'Fallo'."

**¿Para qué se usó y cómo se aplicó?**
Usé este prompt para corregir errores visuales y lógicos específicos. Noté que los textos chocaban con los bordes de los contenedores, así que inyecté clases de espaciado. Además, apliqué pensamiento matemático para corregir la zona de impacto del minijuego, exigiendo que el "Perfect" solo salte si la nota visual y la tecla coinciden exactamente.

---

## 4. Fundamentos de Desarrollo Seguro (Justificación Técnica)
La sanitización de entradas se implementó mediante la función `sanitizeInput()`, la cual elimina los caracteres `<`, `>` y `/` del texto ingresado por el usuario antes de almacenarlo en el estado de la aplicación, previniendo así ataques de Cross-Site Scripting (XSS) que podrían inyectar scripts maliciosos en el DOM. Adicionalmente, la generación de identificadores únicos se realiza utilizando `crypto.randomUUID()` cuando el navegador lo soporta, garantizando que cada reseña tenga un ID impredecible y no secuencial, lo que dificulta ataques de enumeración y manipulación directa de los recursos. 

La validación estricta de formularios complementa la seguridad al rechazar entradas vacías o compuestas únicamente por espacios en blanco, asegurando que solo datos válidos y saneados persistan en el almacenamiento local. El nombre de usuario también se sanitiza antes de almacenarse, y la clave `songrate_db` se gestiona exclusivamente mediante `JSON.parse`/`JSON.stringify` controlados dentro de bloques `try/catch`, evitando corrupción del almacenamiento. Esta combinación de sanitización proactiva, generación segura de IDs y validación rigurosa protege la integridad de los datos almacenados y la seguridad general de la aplicación frente a vectores de ataque comunes.