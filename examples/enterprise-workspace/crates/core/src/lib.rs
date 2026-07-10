//! 核心库：领域模型 + 端口（接口）。
//! 企业惯例：不依赖 web 框架，方便被 CLI / worker / server 复用。

pub mod domain;
pub mod ports;
pub mod services;

pub use domain::user::User;
pub use ports::user_repo::UserRepo;
pub use services::user_service::UserService;
