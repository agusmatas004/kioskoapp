import { createClient, type User } from 'npm:@supabase/supabase-js@2'
import { HttpError } from './http.ts'

export function createAdminClient() {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceRoleKey) {
    throw new HttpError(500, 'Falta configurar Supabase en el servidor.')
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function requireUser(
  request: Request,
  admin: ReturnType<typeof createAdminClient>
): Promise<User> {
  const authorization = request.headers.get('Authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) throw new HttpError(401, 'Iniciá sesión para continuar.')

  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'La sesión no es válida.')
  return data.user
}

export function requiredEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new HttpError(500, `Falta configurar ${name} en el servidor.`)
  return value
}
