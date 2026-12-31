import { Component } from '@angular/core';

import { plant, PLANT_BOX, plantId, type PlantName } from '../drawing';

const NAMES: readonly PlantName[] = ['weed', 'fern', 'feather'];

/** The three plants, drawn once for every print on the page. */
@Component({
  selector: 'ngwr-herkins-plants',
  templateUrl: './plants.html',
  styleUrl: './plants.scss',
})
export class Plants {
  protected readonly plants = NAMES.map(plant);
  protected readonly box = PLANT_BOX;
  protected readonly id = plantId;
}
