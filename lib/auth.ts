import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import prisma from '@/lib/prisma'

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      name: {
        type: 'string',
        required: false,
      },
      role: {
        type: ['ADMIN', 'COACH', 'ATHLETE', 'UNDETERMINED'],
        required: false,
        defaultValue: 'UNDETERMINED',
      },
      firstName: {
        type: 'string',
        required: false,
      },
      lastName: {
        type: 'string',
        required: false,
      },
      phone: {
        type: 'string',
        required: false,
      },
      dateOfBirth: {
        type: 'date',
        required: false,
      },
      gender: {
        type: ['MALE', 'FEMALE'],
        required: false,
      },
    },
  },
})