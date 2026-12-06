import { z } from 'zod';


export const RegisterSchema = z.object({
  name: z.string().max(16).min(3, 'Se espera un nombre de usuario'),
  email: z.string().max(100).trim().min(1, 'Se espera un correo electronico').email('El correo electrónico no es válido'),
  password: z.string().min(8, 'La contraseña tiene que tener al menos 8 caracteres')
})

export const LoginSchema = z.object({
  email: z.string().max(100).trim().min(1, 'Se espera un correo electronico'),
  password: z.string().min(8, 'Ingresa tu contraseña')
})
