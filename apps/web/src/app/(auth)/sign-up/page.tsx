import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { resolveAuthPage, type AuthSearchParams } from '@/lib/auth-page';
import { googleAuthEnabled } from '@/env/server';

export const metadata: Metadata = { title: 'Sign up' };

export default async function Page({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { redirectTo, notice } = await resolveAuthPage(searchParams);
  return (
    <AuthForm
      mode="sign-up"
      redirectTo={redirectTo}
      googleEnabled={googleAuthEnabled}
      notice={notice}
    />
  );
}
