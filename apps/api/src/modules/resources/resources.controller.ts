import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  DefaultValuePipe,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { ResourcesService } from './resources.service';
import { AgmarknetService } from '../../integrations/agmarknet/agmarknet.service';
import {
  CreateMarketPriceDto,
  CreateProductDto,
  CreateResourceTypeDto,
  CreateStockMovementDto,
  MarketPriceQueryDto,
  ResourceTypeQueryDto,
  StockMovementQueryDto,
  StoreTransferDto,
  UpdateProductDto,
  UpdateResourceTypeDto,
} from './resources.dto';

@ApiTags('resources')
@Controller('resources')
export class ResourcesController {
  constructor(
    private readonly resources: ResourcesService,
    private readonly agmarknet: AgmarknetService,
  ) {}

  // Products (main product lines)
  @Get('products')
  listProducts() {
    return this.resources.listProducts();
  }

  @Roles(...ADMINS)
  @Post('products')
  createProduct(@Body() dto: CreateProductDto, @CurrentUser() user: AuthUser) {
    return this.resources.createProduct(dto, user);
  }

  @Roles(...ADMINS)
  @Patch('products/:id')
  updateProduct(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.resources.updateProduct(id, dto);
  }

  // Resource types (stock position)
  @Get('types')
  listTypes(@Query() query: ResourceTypeQueryDto) {
    return this.resources.listTypes(query);
  }

  @Roles(...ADMINS)
  @Post('types')
  createType(@Body() dto: CreateResourceTypeDto, @CurrentUser() user: AuthUser) {
    return this.resources.createType(dto, user);
  }

  @Roles(...ADMINS)
  @Patch('types/:id')
  updateType(
    @Param('id') id: string,
    @Body() dto: UpdateResourceTypeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.resources.updateType(id, dto, user);
  }

  // Stock ledger
  @Get('movements')
  listMovements(@Query() query: StockMovementQueryDto) {
    return this.resources.listMovements(query);
  }

  @Roles(...WRITERS)
  @Post('movements')
  createMovement(@Body() dto: CreateStockMovementDto, @CurrentUser() user: AuthUser) {
    return this.resources.createMovement(dto, user);
  }

  @Get('balances')
  listStoreBalances() {
    return this.resources.listStoreBalances();
  }

  @Roles(...WRITERS)
  @Post('transfers')
  transferStock(@Body() dto: StoreTransferDto, @CurrentUser() user: AuthUser) {
    return this.resources.transferStock(dto, user);
  }

  @Get('batches/:batchCode/trace')
  traceBatch(@Param('batchCode') batchCode: string) {
    return this.resources.traceBatch(batchCode);
  }

  // Market prices
  @Get('market-board')
  marketBoard() {
    return this.resources.marketBoard();
  }

  @Get('market-prices')
  listPrices(@Query() query: MarketPriceQueryDto) {
    return this.resources.listPrices(query);
  }

  @Get('types/:id/price-history')
  @ApiQuery({ name: 'days', required: false, type: Number, description: '1–365, default 90' })
  priceHistory(
    @Param('id') id: string,
    @Query('days', new DefaultValuePipe(90), ParseIntPipe) days: number,
  ) {
    return this.resources.priceHistory(id, Math.min(days, 365));
  }

  @Roles(...WRITERS)
  @Post('market-prices')
  createPrice(@Body() dto: CreateMarketPriceDto, @CurrentUser() user: AuthUser) {
    return this.resources.createPrice(dto, user);
  }

  @Roles(...ADMINS)
  @Post('market-prices/sync')
  sync() {
    return this.agmarknet.sync();
  }
}
