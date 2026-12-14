import { Field, ObjectType } from '@nestjs/graphql';
import { UserObject } from '../users/users.types';

@ObjectType()
export class AuthPayload {
  @Field()
  accessToken!: string;

  @Field(() => UserObject)
  user!: UserObject;
}

@ObjectType()
export class UserMutationPayload {
  @Field(() => UserObject)
  user!: UserObject;
}
