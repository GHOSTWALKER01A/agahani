import type { Metadata } from 'next';
import { getAllFarmerStories } from '@/core/api/public-api';
import { FarmersDirectory } from '@/features/farmers-directory/FarmersDirectory';

export const metadata: Metadata = {
  title: 'Partner farmers in Bihar and Jharkhand',
  description:
    'Meet the farmers and FPOs growing everyday rice, Katarni paddy, desi chana, arhar and makhana for Agahani.',
};

export const revalidate = 1800;

export default async function FarmersPage({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const [{ district }, stories] = await Promise.all([searchParams, getAllFarmerStories()]);
  return <FarmersDirectory stories={stories} initialDistrict={district} />;
}
