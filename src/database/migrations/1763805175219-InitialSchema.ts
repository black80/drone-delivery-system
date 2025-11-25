import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1763805175219 implements MigrationInterface {
    name = 'InitialSchema1763805175219'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."orders_status_enum" AS ENUM('submitted', 'reserved', 'picked_up', 'delivering', 'delivered', 'failed', 'withdrawn')`);
        await queryRunner.query(`CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "originLat" double precision NOT NULL, "originLng" double precision NOT NULL, "destLat" double precision NOT NULL, "destLng" double precision NOT NULL, "status" "public"."orders_status_enum" NOT NULL DEFAULT 'submitted', "assignedDroneId" uuid, CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."drones_status_enum" AS ENUM('idle', 'busy', 'broken')`);
        await queryRunner.query(`CREATE TABLE "drones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "status" "public"."drones_status_enum" NOT NULL DEFAULT 'idle', "latitude" double precision, "longitude" double precision, "currentOrderId" uuid, "heartbeatAt" TIMESTAMP WITH TIME ZONE, "userId" uuid, CONSTRAINT "REL_dc986ab67213ebf1cff43a7fa2" UNIQUE ("userId"), CONSTRAINT "PK_3137fc855d37186eeccd193569f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."users_type_enum" AS ENUM('admin', 'enduser', 'drone')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "name" character varying NOT NULL, "type" "public"."users_type_enum" NOT NULL, CONSTRAINT "UQ_51b8b26ac168fbe7d6f5653e6cf" UNIQUE ("name"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "drone_handoffs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "orderId" uuid NOT NULL, "fromDroneId" uuid NOT NULL, "toDroneId" uuid, "notes" character varying(255), CONSTRAINT "PK_e75e085e3e6abf652ad6fbbea90" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_ee45c3e07e138dd2c6a2d5eccee" FOREIGN KEY ("assignedDroneId") REFERENCES "drones"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "drones" ADD CONSTRAINT "FK_dc986ab67213ebf1cff43a7fa28" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "drones" DROP CONSTRAINT "FK_dc986ab67213ebf1cff43a7fa28"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_ee45c3e07e138dd2c6a2d5eccee"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1"`);
        await queryRunner.query(`DROP TABLE "drone_handoffs"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_type_enum"`);
        await queryRunner.query(`DROP TABLE "drones"`);
        await queryRunner.query(`DROP TYPE "public"."drones_status_enum"`);
        await queryRunner.query(`DROP TABLE "orders"`);
        await queryRunner.query(`DROP TYPE "public"."orders_status_enum"`);
    }

}
