import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import {
  AdjustStockInput,
  CreateIngredientInput,
  SetLowStockThresholdInput,
  SetProductIngredientsInput,
} from './dto/inventory.inputs';
import {
  IngredientObject,
  LowStockNotificationObject,
  StockMovementObject,
} from './inventory.types';
import { InventoryService } from './inventory.service';

@Resolver()
export class InventoryResolver {
  constructor(private readonly inventory: InventoryService) {}

  @Query(() => [IngredientObject])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
  ingredients() {
    return this.inventory.listIngredients();
  }

  @Query(() => [StockMovementObject])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
  stockMovements(
    @Args('ingredientId', { type: () => ID, nullable: true })
    ingredientId?: string,
  ) {
    return this.inventory.listMovements(ingredientId);
  }

  @Query(() => [LowStockNotificationObject])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  lowStockNotifications() {
    return this.inventory.listLowStockNotifications();
  }

  @Mutation(() => IngredientObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  createIngredient(@Args('input') input: CreateIngredientInput) {
    return this.inventory.createIngredient(input);
  }

  @Mutation(() => IngredientObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.EMPLOYEE, Role.MANAGER, Role.ADMIN)
  adjustStock(@Args('input') input: AdjustStockInput) {
    return this.inventory
      .adjustStock(input)
      .then(({ ingredient }) => ingredient);
  }

  @Mutation(() => IngredientObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  setLowStockThreshold(@Args('input') input: SetLowStockThresholdInput) {
    return this.inventory.setLowStockThreshold(input);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  async setProductIngredients(
    @Args('input') input: SetProductIngredientsInput,
  ) {
    await this.inventory.setProductIngredients(input);
    return true;
  }
}
