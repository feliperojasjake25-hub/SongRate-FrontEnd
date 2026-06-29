# 🎵 SongRate - Plataforma de Reseñas Musicales & Rhythm Arcade

## 📌 Descripción del Proyecto
SongRate es una Single Page Application (SPA) desarrollada en React para la evaluación de Programación Front-End. La plataforma permite gestionar un catálogo personal de reseñas musicales, integrando además un minijuego interactivo de ritmo (Rhythm Arcade). 

El proyecto fue desarrollado cumpliendo estrictamente con los criterios de evaluación, aplicando buenas prácticas de desarrollo, diseño UI/UX responsivo (Maximalismo/Neon Arcade) y principios de ciberseguridad.

## ⚙️ Instrucciones de Instalación y Ejecución
Para levantar este proyecto de forma local, sigue estos pasos en tu terminal:

1. Clona este repositorio o descomprime el archivo ZIP.
2. Ingresa a la carpeta raíz del proyecto:
   `cd songrate`
3. Instala las dependencias necesarias (esto generará la carpeta node_modules):
   `npm install`
4. Inicia el servidor de desarrollo:
   `npm start`
5. Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## 🛠️ Tecnologías y Criterios Aplicados

### 1. Elementos de React (Criterio 3.1.1)
* Uso intensivo de Hooks (`useState`, `useEffect`) para el manejo del estado global de las reseñas, los filtros y la lógica del minijuego en tiempo real.
* Renderizado dinámico de componentes y renderizado condicional para estados de `loading` y alertas de feedback (Toasts).

### 2. Desarrollo Seguro y Ciberseguridad (Criterio 3.1.2)
* **Sanitización de Inputs:** Implementación de la función `sanitizeInput()` para neutralizar caracteres especiales (`<`, `>`, `/`) y mitigar ataques de inyección de código (XSS).
* **Integridad de Datos:** Generación de identificadores únicos e impredecibles mediante `crypto.randomUUID()` / `Date.now()` para prevenir colisiones y ataques IDOR.
* Validación estricta de formularios evitando el envío de cadenas vacías.

### 3. Operaciones CRUD y Persistencia (Criterio 3.1.3)
* **Create, Read, Update, Delete:** Lógica completa para gestionar las reseñas.
* **Local Storage:** Persistencia de datos en el navegador del usuario bajo la clave `songrate_db`. Incluye almacenamiento del perfil del usuario (Nombre y Biografía).

### 4. Consumo de API Externa (Criterio 3.1.4)
* **Endpoint:** `https://jsonplaceholder.typicode.com/posts?_limit=6`
* **Implementación:** Si el Local Storage se encuentra vacío al inicializar la app, se realiza un `fetch` asíncrono manejado con bloques `try/catch`. Los datos se transforman y se guardan como el catálogo inicial de reseñas, asignando portadas aleatorias mediante `picsum.photos`.

## 🤖 Uso de Inteligencia Artificial (IA)
Se utilizó **OpenCode AI / DeepSeek** como asistente de desarrollo para:
1. Reestructurar el layout responsivo de 3 columnas utilizando el sistema de grillas de Bootstrap 5.
2. Refinar y optimizar los algoritmos matemáticos de colisión para el minijuego de ritmo.
3. Generar funciones auxiliares de ciberseguridad.
*Los prompts exactos y sus resultados se encuentran detallados en el archivo adjunto `PROMPTS.md`.*

---
**Desarrollado para evaluación académica.**