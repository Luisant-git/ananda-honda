import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CustomerModule } from './customer/customer.module';
import { PaymentModeModule } from './payment-mode/payment-mode.module';
import { TypeOfPaymentModule } from './type-of-payment/type-of-payment.module';
import { TypeOfCollectionModule } from './type-of-collection/type-of-collection.module';
import { PaymentCollectionModule } from './payment-collection/payment-collection.module';
import { ServicePaymentCollectionModule } from './service-payment-collection/service-payment-collection.module';
import { ServicePaymentModeModule } from './service-payment-mode/service-payment-mode.module';
import { ServiceTypeOfPaymentModule } from './service-type-of-payment/service-type-of-payment.module';
import { AuthModule } from './auth/auth.module';
import { VehicleModelModule } from './vehicle-model/vehicle-model.module';
import { UserModule } from './user/user.module';
import { MenuPermissionModule } from './menu-permission/menu-permission.module';
import { EnquiryModule } from './enquiry/enquiry.module';
import { WhatsappModule } from './whatsapp/whatsapp.module';
import { PdfModule } from './pdf/pdf.module';
import { ServiceTypeOfCollectionModule } from './service-type-of-collection/service-type-of-collection.module';
import { SalesInvoiceModule } from './sales-invoice/sales-invoice.module';
import { ServiceJobCardModule } from './service-job-card/service-job-card.module';
import { ServiceTypeModule } from './service-type/service-type.module';
import { ServiceTypeOfPartModule } from './service-type-of-part/service-type-of-part.module';
import { ServiceRemainderTemplateModule } from './service-remainder-template/service-remainder-template.module';
import { ScheduleModule } from '@nestjs/schedule';
import { LocationModule } from './location/location.module';
import { PaymentTypeModule } from './payment-type/payment-type.module';


import { PineLabsModule } from './pine-labs/pine-labs.module';
import { PineLabsConfigModule } from './pine-labs-config/pine-labs-config.module';
import { FeedbackNotificationModule } from './feedback-notification/feedback-notification.module';
import { BrandMiddleware } from './common/brand.middleware';
import { ClsModule } from 'nestjs-cls';
import { AnandaMisModule } from './ananda-mis/ananda-mis.module';
import { BranchModule } from './branch/branch.module';

@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: { mount: true },
    }),
    ScheduleModule.forRoot(),
    CustomerModule,
    PaymentModeModule,
    TypeOfPaymentModule,
    TypeOfCollectionModule,
    PaymentCollectionModule,
    ServicePaymentCollectionModule,
    ServicePaymentModeModule,
    ServiceTypeOfPaymentModule,
    AuthModule,
    VehicleModelModule,
    UserModule,
    MenuPermissionModule,
    EnquiryModule,
    WhatsappModule,
    PdfModule,
    ServiceTypeOfCollectionModule,
    SalesInvoiceModule,
    ServiceJobCardModule,
    ServiceTypeModule,
    ServiceTypeOfPartModule,
    ServiceRemainderTemplateModule,
    LocationModule,
    PaymentTypeModule,
    PineLabsModule,
    PineLabsConfigModule,
    CustomerModule, 
    PaymentModeModule, 
    TypeOfPaymentModule, 
    TypeOfCollectionModule, 
    PaymentCollectionModule, 
    ServicePaymentCollectionModule, 
    ServicePaymentModeModule, 
    ServiceTypeOfPaymentModule, 
    AuthModule, 
    VehicleModelModule, 
    UserModule, 
    MenuPermissionModule, 
    EnquiryModule, 
    WhatsappModule, 
    PdfModule, 
    ServiceTypeOfCollectionModule, 
    SalesInvoiceModule, 
    ServiceJobCardModule, 
    ServiceTypeModule, 
    ServiceTypeOfPartModule, 
    ServiceRemainderTemplateModule, 
    LocationModule, 
    PaymentTypeModule,
    PineLabsModule, 
    PineLabsConfigModule,
    FeedbackNotificationModule,
    AnandaMisModule,
    BranchModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(BrandMiddleware).forRoutes('*');
  }
}
