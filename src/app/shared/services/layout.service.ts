import { Injectable, signal } from '@angular/core';

const isDesktop = () => typeof window === 'undefined' || window.innerWidth >= 768;

@Injectable({
  providedIn: 'root',
})
export class LayoutService {
  // Começa aberta no desktop e fechada no mobile para não cobrir a tela ao carregar.
  isSidebarOpen = signal(isDesktop());

  toggleSidebar() {
    this.isSidebarOpen.update((v) => !v);
  }

  closeSidebar() {
    this.isSidebarOpen.set(false);
  }

  closeOnMobile() {
    if (!isDesktop()) this.isSidebarOpen.set(false);
  }
}