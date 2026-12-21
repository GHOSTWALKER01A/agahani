import type { FieldValues, Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

/** Typed bridge for Zod v4 schemas with coercion/defaults under React Hook Form v7. */
export function zodFormResolver<T extends FieldValues>(schema: unknown): Resolver<T> {
  return zodResolver(schema as Parameters<typeof zodResolver>[0]) as unknown as Resolver<T>;
}
