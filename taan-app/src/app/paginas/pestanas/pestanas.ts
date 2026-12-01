import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, listOutline, personCircleOutline } from 'ionicons/icons';

import { PerfilCiudadano } from '@taan/comun/cuenta/perfil-ciudadano';
import { AvisosPush } from '../../core/avisos-push';

/** Pestañas del ciudadano. Provee el perfil a todas, como el marco ciudadano de la web, y activa los avisos push. */
@Component({
  selector: 'taan-pestanas',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  providers: [PerfilCiudadano],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="reportar">
          <ion-icon name="add-circle-outline" aria-hidden="true" />
          <ion-label>Reportar</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="mis-reportes">
          <ion-icon name="list-outline" aria-hidden="true" />
          <ion-label>Mis reportes</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="perfil">
          <ion-icon name="person-circle-outline" aria-hidden="true" />
          <ion-label>Perfil</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class Pestanas {
  constructor() {
    addIcons({ addCircleOutline, listOutline, personCircleOutline });
    inject(AvisosPush).activar();
  }
}
