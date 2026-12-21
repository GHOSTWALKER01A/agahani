import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RecipeView } from '@/features/gallery-stores/RecipeView';
import { RECIPES } from '@/features/gallery-stores/recipes.data';

export function generateStaticParams() {
  return RECIPES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const recipe = RECIPES.find((r) => r.slug === slug);
  if (!recipe) return { title: 'Recipe not found' };
  return {
    title: recipe.titleEn,
    description: recipe.summaryEn,
  };
}

export default async function RecipePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const recipe = RECIPES.find((r) => r.slug === slug);
  if (!recipe) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.titleEn,
    description: recipe.summaryEn,
    prepTime: `PT${recipe.prepMinutes}M`,
    recipeYield: `${recipe.servings} servings`,
    recipeIngredient: recipe.ingredientsEn,
    recipeInstructions: recipe.stepsEn.map((text) => ({ '@type': 'HowToStep', text })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <RecipeView recipe={recipe} />
    </>
  );
}
