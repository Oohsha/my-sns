import AuthForm from '@/components/AuthForm';

export default async function LoginPage({
  searchParams,
}: { searchParams: Promise<{ confirmation?: string }> }) {
  const { confirmation } = await searchParams;
  return <AuthForm signup={false} confirmation={confirmation} />;
}
