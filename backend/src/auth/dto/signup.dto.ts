import { Transform } from 'class-transformer';
import { Matches, MaxLength, MinLength } from 'class-validator';
import { LoginDto } from './login.dto';

export class SignUpDto extends LoginDto {
  @MinLength(8, { message: '비밀번호는 8자 이상 입력해주세요.' })
  declare password: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @Matches(/^[\p{L}\p{N}_-]{2,24}$/u, {
    message: '닉네임은 2~24자의 문자, 숫자, _, -를 사용할 수 있습니다.',
  })
  @MaxLength(24)
  nickname: string;
}
