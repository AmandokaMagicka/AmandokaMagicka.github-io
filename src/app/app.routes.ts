import { Routes } from '@angular/router';
import { AboutPage } from './features/home/about-page';
import { HomePage } from './features/home/home-page';
import { ProfilePage } from './features/profile/profile-page';
import { DicePage } from './features/dice/dice-page';
import { LegacyPage } from './features/home/legacy-page';

export const routes: Routes = [
  { path: '', component: HomePage, title: 'Início | Amandoka Magicka' },
  { path: 'sobre', component: AboutPage, title: 'Sobre | Amandoka Magicka' },
  { path: 'legado', component: LegacyPage, title: 'Seu legado | Amandoka Magicka' },
  { path: 'perfil', component: ProfilePage, title: 'Perfil local | Amandoka Magicka' },
  { path: 'dados', component: DicePage, title: 'Dados & rolagens | Amandoka Magicka' },
  { path: '**', redirectTo: '' },
];
