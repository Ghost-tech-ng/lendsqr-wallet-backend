import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary();
    table.string('email').notNullable().unique();
    table.string('password').notNullable();
    table.string('first_name').notNullable();
    table.string('last_name').notNullable();
    table.timestamps(true, true);
  });

  await knex.schema.createTable('wallets', (table) => {
    table.uuid('id').primary();
    table.uuid('user_id').notNullable().unique().references('id').inTable('users').onDelete('CASCADE');
    table.decimal('balance', 15, 2).notNullable().defaultTo(0.0);
    table.string('currency', 3).notNullable().defaultTo('NGN');
    table.string('status').notNullable().defaultTo('active');
    table.timestamps(true, true);
  });

  await knex.schema.createTable('transactions', (table) => {
    table.uuid('id').primary();
    table.uuid('wallet_id').notNullable().references('id').inTable('wallets').onDelete('CASCADE');
    table.string('type').notNullable();
    table.decimal('amount', 15, 2).notNullable();
    table.string('status').notNullable();
    // Unique reference makes funding idempotent: replaying a payment reference is rejected by the database.
    table.string('reference').notNullable().unique();
    table.json('metadata');
    table.timestamps(true, true);
    table.index(['wallet_id', 'created_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('transactions');
  await knex.schema.dropTableIfExists('wallets');
  await knex.schema.dropTableIfExists('users');
}
