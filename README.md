# ENA Help Desk — Guía de Instalación y Deploy

## Requisitos previos
- Node.js 18+ instalado en tu computadora
- Cuenta gratuita en [supabase.com](https://supabase.com)
- Cuenta gratuita en [vercel.com](https://vercel.com)
- Cuenta en [github.com](https://github.com) para conectar con Vercel

---

## PASO 1 — Crear el proyecto en Supabase

1. Entrá a https://supabase.com → **New Project**
2. Poné nombre: `ena-helpdesk`
3. Elegí una contraseña para la BD y guardala
4. Región: **South America (São Paulo)**
5. Esperá 2 minutos que termine de crear

---

## PASO 2 — Ejecutar el schema de base de datos

1. En el dashboard de Supabase → **SQL Editor** → **New Query**
2. Copiá y pegá todo el contenido del archivo `supabase/schema.sql`
3. Ejecutá (botón Run o Ctrl+Enter)
4. Verificá que no haya errores

---

## PASO 3 — Configurar las variables de entorno

1. En el dashboard de Supabase → **Project Settings** → **API**
2. Copiá:
   - **Project URL** (ej: `https://xxxx.supabase.co`)
   - **anon / public key** (la clave larga que empieza con `eyJ...`)
3. Copiá el archivo `.env.example` y renombralo `.env`
4. Pegá los valores:
```
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...tu-clave...
```

---

## PASO 4 — Instalar y correr localmente

```bash
cd ena-helpdesk
npm install
npm run dev
```

Abrí http://localhost:5173

---

## PASO 5 — Crear el primer usuario administrador

1. Abrí la app en http://localhost:5173
2. Hacé clic en **Registrarse** y creá tu cuenta con tu email
3. Confirmá el email (Supabase te manda un link)
4. Volvé al dashboard de Supabase → **SQL Editor** y ejecutá:

```sql
update public.profiles
set role = 'admin'
where email = 'tu@email.com';
```

5. Recargá la app — ya vas a ver el menú de Administración

---

## PASO 6 — Deploy en Vercel (acceso online)

1. Subí la carpeta `ena-helpdesk` a un repositorio GitHub
2. Entrá a https://vercel.com → **Add New Project**
3. Importá el repositorio
4. En **Environment Variables** agregá:
   - `VITE_SUPABASE_URL` = tu URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` = tu clave anon
5. Hacé clic en **Deploy**
6. En ~2 minutos tenés tu URL tipo `ena-helpdesk.vercel.app`

---

## Gestión de usuarios (admin)

Una vez que estés logueado como admin:

- **Invitar usuarios**: Admin → Usuarios → botón "Invitar Usuario"
  - El sistema crea la cuenta y envía un email de confirmación
  - Podés asignarles el rol directamente (Solicitante / Analista / Supervisor / Admin)
- **Cambiar rol**: hacé clic en el ícono de edición en la fila del usuario
- **Desactivar usuario**: ícono de X en la fila del usuario

---

## Roles y permisos

| Rol | Puede |
|-----|-------|
| **Solicitante** | Crear tickets, ver sus propios tickets, agregar comentarios |
| **Analista** | Ver todos los tickets, cambiar estados, agregar notas internas |
| **Supervisor** | Todo lo anterior + reasignar tickets + ver dashboard |
| **Admin** | Todo + gestionar usuarios y categorías |

---

## Estructura del proyecto

```
src/
├── lib/supabase.js          # Cliente Supabase
├── contexts/AuthContext.jsx  # Estado de autenticación
├── components/               # Componentes reutilizables
│   ├── Layout.jsx            # Sidebar + header
│   ├── ProtectedRoute.jsx    # Guards de rutas
│   ├── StatusBadge.jsx       # Badge de estado
│   └── PriorityBadge.jsx     # Badge de prioridad
└── pages/
    ├── Login.jsx             # Pantalla de login
    ├── Signup.jsx            # Registro de usuario
    ├── Dashboard.jsx         # Panel principal con KPIs
    └── tickets/
        ├── TicketList.jsx    # Listado con filtros
        ├── NewTicket.jsx     # Formulario de creación
        └── TicketDetail.jsx  # Vista completa + comentarios
    └── admin/
        ├── Users.jsx         # Gestión de usuarios
        └── Categories.jsx    # Gestión de categorías
```

---

## Soporte
Ante dudas, revisá la documentación de Supabase: https://supabase.com/docs
