import { LocationShareForm } from '@/features/location-share/LocationShareForm';

export default async function ShareFarmerLocationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <LocationShareForm token={token} />;
}
