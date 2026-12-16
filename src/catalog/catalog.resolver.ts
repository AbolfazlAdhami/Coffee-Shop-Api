import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Role } from '@prisma/client';
import { GqlAuthGuard } from '../auth/guards/gql-auth/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CatalogService } from './catalog.service';
import { CategoryObject, ProductObject } from './catalog.types';
import { CreateCategoryInput } from './dto/create-category.input';
import { UpdateCategoryInput } from './dto/update-category.input';
import { CreateProductInput } from './dto/create-product.input';
import { UpdateProductInput } from './dto/update-product.input';
import {
  ProductCursorFilterInput,
  ProductFilterInput,
} from './dto/product-filter.input';

@Resolver()
export class CatalogResolver {
  constructor(private readonly catalogService: CatalogService) {}

  @Query(() => [CategoryObject])
  categories() {
    return this.catalogService.listCategories();
  }

  @Query(() => [ProductObject])
  products(@Args('filter', { nullable: true }) filter?: ProductFilterInput) {
    return this.catalogService.listProducts(filter ?? new ProductFilterInput());
  }

  @Query(() => [ProductObject])
  productsPage(
    @Args('filter', { nullable: true }) filter?: ProductCursorFilterInput,
  ) {
    return this.catalogService.listProductsCursor(
      filter ?? new ProductCursorFilterInput(),
    );
  }

  @Mutation(() => CategoryObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  createCategory(@Args('input') input: CreateCategoryInput) {
    return this.catalogService.createCategory(input);
  }

  @Mutation(() => CategoryObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  updateCategory(@Args('input') input: UpdateCategoryInput) {
    return this.catalogService.updateCategory(input);
  }

  @Mutation(() => CategoryObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  setCategoryActive(
    @Args('id', { type: () => ID }) id: string,
    @Args('isActive') isActive: boolean,
  ) {
    return this.catalogService.setCategoryActive(id, isActive);
  }

  @Mutation(() => ProductObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  createProduct(@Args('input') input: CreateProductInput) {
    return this.catalogService.createProduct(input);
  }

  @Mutation(() => ProductObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  updateProduct(@Args('input') input: UpdateProductInput) {
    return this.catalogService.updateProduct(input);
  }

  @Mutation(() => ProductObject)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.ADMIN)
  setProductAvailability(
    @Args('id', { type: () => ID }) id: string,
    @Args('isAvailable') isAvailable: boolean,
  ) {
    return this.catalogService.setProductAvailability(id, isAvailable);
  }
}
