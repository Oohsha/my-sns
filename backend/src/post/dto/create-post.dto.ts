import { Transform } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';

export class CreatePostDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(4000)
  content = '';
}
