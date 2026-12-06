import { DataTypes } from "sequelize";
import { sequelize } from "../config/database";

const Cliente = sequelize.define("Cliente", {
    codigo: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    nombre: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    correo:{
        type: DataTypes.STRING(120),
        allowNull: false,
        unique: true
    },
    direccion: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    telefono: {
        type: DataTypes.STRING,
        allowNull: true
    }
}, {
    tableName: "cliente",
    timestamps: false
});

export default Cliente;
