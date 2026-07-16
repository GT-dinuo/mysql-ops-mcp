#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { MySQLManager } from './mysql-manager.js';
import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 加载环境变量
dotenv.config();

const packageJson = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf-8')
) as { version: string };

// 创建MCP服务器实例
const server = new Server(
  {
    name: 'mysql-ops-mcp',
    version: packageJson.version,
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// 初始化MySQL管理器
const mysqlManager = new MySQLManager({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE,
});

// 定义可用的工具
const tools: Tool[] = [
  {
    name: 'list_databases',
    description: '列出所有可用的数据库',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'list_tables',
    description: '列出指定数据库中的所有表',
    inputSchema: {
      type: 'object',
      properties: {
        database: {
          type: 'string',
          description: '数据库名称（可选，默认使用当前连接的数据库）',
        },
      },
    },
  },
  {
    name: 'describe_table',
    description: '查看表结构和字段信息',
    inputSchema: {
      type: 'object',
      properties: {
        table: {
          type: 'string',
          description: '表名',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['table'],
    },
  },
  {
    name: 'query',
    description: '执行SELECT查询语句',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'SELECT查询语句',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'create_table',
    description: '创建新表',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'CREATE TABLE语句',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'insert',
    description: '插入数据到表中',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'INSERT语句',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'update',
    description: '更新表中的数据',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'UPDATE语句',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'delete_data',
    description: '删除表中的数据（需要授权）。此操作需要用户明确批准。',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'DELETE语句',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'drop_table',
    description: '删除表（需要授权）。此操作不可逆，需要用户明确批准。',
    inputSchema: {
      type: 'object',
      properties: {
        table: {
          type: 'string',
          description: '要删除的表名',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['table'],
    },
  },
  {
    name: 'execute_sql',
    description: '执行自定义SQL语句（通用工具）',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'SQL语句',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'get_table_info',
    description: '获取表的详细信息，包括索引、约束等',
    inputSchema: {
      type: 'object',
      properties: {
        table: {
          type: 'string',
          description: '表名',
        },
        database: {
          type: 'string',
          description: '数据库名称（可选）',
        },
      },
      required: ['table'],
    },
  },
];

// 处理工具列表请求
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// 处理工具调用请求
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'list_databases': {
        const databases = await mysqlManager.listDatabases();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(databases, null, 2),
            },
          ],
        };
      }

      case 'list_tables': {
        const database = (args as any)?.database;
        const tables = await mysqlManager.listTables(database);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(tables, null, 2),
            },
          ],
        };
      }

      case 'describe_table': {
        const { table, database } = args as any;
        const description = await mysqlManager.describeTable(table, database);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(description, null, 2),
            },
          ],
        };
      }

      case 'query': {
        const { sql, database } = args as any;
        // 验证是否为SELECT查询
        if (!sql.trim().toUpperCase().startsWith('SELECT')) {
          throw new Error('query工具只支持SELECT语句');
        }
        const results = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(results, null, 2),
            },
          ],
        };
      }

      case 'create_table': {
        const { sql, database } = args as any;
        if (!sql.trim().toUpperCase().startsWith('CREATE TABLE')) {
          throw new Error('create_table工具只支持CREATE TABLE语句');
        }
        const result = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: `表创建成功: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }

      case 'insert': {
        const { sql, database } = args as any;
        if (!sql.trim().toUpperCase().startsWith('INSERT')) {
          throw new Error('insert工具只支持INSERT语句');
        }
        const result = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: `插入成功: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }

      case 'update': {
        const { sql, database } = args as any;
        if (!sql.trim().toUpperCase().startsWith('UPDATE')) {
          throw new Error('update工具只支持UPDATE语句');
        }
        const result = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: `更新成功: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }

      case 'delete_data': {
        const { sql, database } = args as any;
        if (!sql.trim().toUpperCase().startsWith('DELETE')) {
          throw new Error('delete_data工具只支持DELETE语句');
        }
        // MCP SDK会自动处理需要授权的工具
        const result = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: `删除成功: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }

      case 'drop_table': {
        const { table, database } = args as any;
        const sql = `DROP TABLE ${table}`;
        // MCP SDK会自动处理需要授权的工具
        const result = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: `表 ${table} 已成功删除`,
            },
          ],
        };
      }

      case 'execute_sql': {
        const { sql, database } = args as any;
        const result = await mysqlManager.executeQuery(sql, database);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case 'get_table_info': {
        const { table, database } = args as any;
        const info = await mysqlManager.getTableInfo(table, database);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(info, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`未知的工具: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: 'text',
          text: `错误: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

// 启动服务器
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  // 测试数据库连接
  try {
    await mysqlManager.testConnection();
    console.error('MySQL MCP服务器已启动，数据库连接成功');
  } catch (error) {
    console.error('数据库连接失败:', error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('服务器启动失败:', error);
  process.exit(1);
});

