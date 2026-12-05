import { Routes } from '@angular/router';
import { AboutPage } from './features/home/about-page';
import { HomePage } from './features/home/home-page';
import { ProfilePage } from './features/profile/profile-page';
import { DicePage } from './features/dice/dice-page';
import { LegacyPage } from './features/home/legacy-page';
import { characterCreatorSessionGuard } from './features/characters/character-creator.guard';

export const routes: Routes = [
  { path: '', component: HomePage, title: 'Início | Amandoka Magicka' },
  { path: 'sobre', component: AboutPage, title: 'Sobre | Amandoka Magicka' },
  { path: 'legado', component: LegacyPage, title: 'Seu legado | Amandoka Magicka' },
  { path: 'perfil', component: ProfilePage, title: 'Perfil local | Amandoka Magicka' },
  { path: 'dados', component: DicePage, title: 'Dados & rolagens | Amandoka Magicka' },
  { path: 'personagens', pathMatch: 'full', loadComponent: () => import('./features/characters/character-library-page').then((page) => page.CharacterLibraryPage),
    canActivate: [characterCreatorSessionGuard], title: 'Meus personagens | Amandoka Magicka' },
  { path: 'personagens/criar', loadComponent: () => import('./features/characters/character-creator-page').then((page) => page.CharacterCreatorPage),
    canActivate: [characterCreatorSessionGuard], title: 'Criar personagem | Amandoka Magicka' },
  { path: '**', redirectTo: '' },
];
