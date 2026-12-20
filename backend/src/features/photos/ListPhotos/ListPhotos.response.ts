import { ApiProperty } from '@nestjs/swagger';
import { PhotoResponse } from '../shared/photo';

export class ListPhotosResponse {
  @ApiProperty({
    description: 'False until R2 is configured; devices keep their photos',
  })
  enabled!: boolean;

  @ApiProperty({ type: [PhotoResponse] })
  photos!: PhotoResponse[];
}
