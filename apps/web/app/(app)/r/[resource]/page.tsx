'use client';
import { useParams } from 'next/navigation';
import ResourceList from '@/components/ResourceList';
import { useResourceMeta } from '@/lib/hooks';
import { Empty, PageHeader, Skeleton, TableSkeleton } from '@/components/ui';

export default function ResourcePage() {
  const { resource } = useParams<{ resource: string }>()!;
  const { data: meta, isLoading } = useResourceMeta(resource);
  if (isLoading) return <div><Skeleton className="mb-6 h-8 w-48" /><div className="rounded-[14px] border border-line"><TableSkeleton /></div></div>;
  if (!meta) return <><PageHeader title="Page introuvable" /><Empty title="Cette ressource n’existe pas." /></>;
  return <ResourceList key={resource} meta={meta} />;
}
