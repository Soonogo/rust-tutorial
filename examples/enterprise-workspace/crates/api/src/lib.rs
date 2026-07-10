//! API 层：把 domain 模型映射成对外 DTO。
//! 真实项目这里会接 axum/actix 的路由；示例保持轻量可编译。

use my_core::User;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct UserDto {
    pub id: String,
    pub name: String,
    pub email: String,
}

impl From<User> for UserDto {
    fn from(u: User) -> Self {
        Self {
            id: u.id,
            name: u.name,
            email: u.email,
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct CreateUserRequest {
    pub id: String,
    pub name: String,
    pub email: String,
}

/// 模拟「路由表」——在真实服务里会是 axum Router
pub fn describe_routes() -> &'static [&'static str] {
    &["GET /users/:id", "POST /users"]
}
