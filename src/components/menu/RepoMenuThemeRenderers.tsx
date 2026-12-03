import React from 'react';
import { Menu3DBrochureView } from './Menu3DBrochureView';
import { RepoLayoutsCollectionA } from './RepoLayoutsCollectionA';
import { RepoLayoutsCollectionB } from './RepoLayoutsCollectionB';
import { RepoRendererProps } from './RepoRenderersShared';

const COLLECTION_B_LAYOUTS = new Set([
  'tinder-swipe-deck',
  'macos-dock-orbit',
  'spotlight-3d-hover',
  'daisy-diff-compare',
  'shadcn-sheet-table',
  'book-flip-pages',
  'needle-ar-table-view',
  'self-order-kiosk',
  'kinetic-ticker-cards',
  'swiss-bauhaus-grid',
  'morphing-expand-cards',
  'carousel-split-showcase',
]);

export const RepoMenuThemeRenderers: React.FC<RepoRendererProps> = (props) => {
  if (props.layoutType === 'brochure-3d') {
    return (
      <Menu3DBrochureView
        restaurant={props.restaurant}
        categories={props.categories}
        items={props.items}
        allItems={props.allItems}
        getQty={props.getQty}
        onQuickAdd={props.onQuickAdd}
        onQuickDecrement={props.onQuickDecrement}
        onOpenCustomize={props.onOpenCustomize}
        isEn={props.isEn}
      />
    );
  }

  if (COLLECTION_B_LAYOUTS.has(props.layoutType)) {
    return <RepoLayoutsCollectionB {...props} />;
  }

  return <RepoLayoutsCollectionA {...props} />;
};
