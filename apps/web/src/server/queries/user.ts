import 'server-only';
import { cache } from 'react';
import type { UserDto } from '@/lib/dto';
import { requirePageSession } from '@/server/dal';

export const getCurrentUser = cache(async (): Promise<UserDto> => {
  const { user } = await requirePageSession();
  return { name: user.name, email: user.email, image: user.image ?? null };
});
