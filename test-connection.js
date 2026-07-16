#!/usr/bin/env node

/**
 * 数据库连接测试脚本
 * 用于在配置 MCP 之前测试数据库连接是否正常
 */

import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 加载环境变量
dotenv.config({ path: join(__dirname, '.env') });

async function testConnection() {
  console.log('🔍 正在测试数据库连接...\n');
  
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE,
  };

  console.log('📋 连接配置:');
  console.log(`   主机: ${config.host}`);
  console.log(`   端口: ${config.port}`);
  console.log(`   用户: ${config.user}`);
  console.log(`   密码: ${'*'.repeat(config.password.length)}`);
  console.log(`   数据库: ${config.database || '(未指定)'}\n`);

  let connection;
  
  try {
    // 尝试连接
    console.log('⏳ 正在连接数据库...');
    connection = await mysql.createConnection(config);
    console.log('✅ 连接成功!\n');

    // 测试查询
    console.log('🔍 执行测试查询...');
    const [rows] = await connection.query('SELECT VERSION() as version');
    console.log(`✅ MySQL 版本: ${rows[0].version}\n`);

    // 列出数据库
    console.log('📚 可用的数据库:');
    const [databases] = await connection.query('SHOW DATABASES');
    databases.forEach((db, index) => {
      console.log(`   ${index + 1}. ${db.Database}`);
    });
    console.log();

    // 如果指定了数据库，列出表
    if (config.database) {
      console.log(`📋 数据库 "${config.database}" 中的表:`);
      const [tables] = await connection.query('SHOW TABLES');
      if (tables.length === 0) {
        console.log('   (该数据库中没有表)');
      } else {
        tables.forEach((table, index) => {
          const tableName = table[`Tables_in_${config.database}`];
          console.log(`   ${index + 1}. ${tableName}`);
        });
      }
      console.log();
    }

    console.log('✅ 所有测试通过！数据库连接正常。');
    console.log('🎉 你可以继续配置 MCP 服务器了。\n');
    
  } catch (error) {
    console.error('❌ 连接失败!\n');
    console.error('错误信息:', error.message);
    console.error('\n💡 常见问题排查:');
    console.error('   1. 检查 MySQL 服务是否正在运行');
    console.error('   2. 检查 .env 文件中的配置是否正确');
    console.error('   3. 检查用户名和密码是否正确');
    console.error('   4. 检查数据库用户是否有足够的权限');
    console.error('   5. 检查防火墙设置\n');
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// 运行测试
testConnection().catch((error) => {
  console.error('发生未预期的错误:', error);
  process.exit(1);
});

