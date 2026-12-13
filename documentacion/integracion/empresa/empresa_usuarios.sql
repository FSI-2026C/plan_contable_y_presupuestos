BEGIN;

CREATE SCHEMA IF NOT EXISTS fin_comun;

CREATE TABLE fin_comun.empresa (
    codigo_empresa VARCHAR(64) PRIMARY KEY,
    ruc VARCHAR(11) NOT NULL,
    razon_social VARCHAR(200) NOT NULL,
    empresa_prueba VARCHAR(1) NOT NULL,
    estado_registro VARCHAR(1) NOT NULL DEFAULT 'A',
    CONSTRAINT empresa_codigo_no_vacio CHECK (
        length(btrim(codigo_empresa)) > 0
    ),
    CONSTRAINT empresa_ruc_valido CHECK (
        ruc ~ '^[0-9]{11}$'
    ),
    CONSTRAINT empresa_razon_social_no_vacia CHECK (
        length(btrim(razon_social)) > 0
    ),
    CONSTRAINT empresa_prueba_valida CHECK (
        empresa_prueba IN ('S', 'N')
    ),
    CONSTRAINT empresa_estado_valido CHECK (
        estado_registro IN ('A', 'I')
    )
);

CREATE TABLE fin_comun.usuario (
    codigo_usuario VARCHAR(64) PRIMARY KEY,
    nombre_usuario VARCHAR(150) NOT NULL,
    nombre_completo VARCHAR(200) NOT NULL,
    correo VARCHAR(254),
    hash_contrasena VARCHAR(255) NOT NULL,
    rol_usuario VARCHAR(3) NOT NULL DEFAULT 'USR',
    estado_registro VARCHAR(1) NOT NULL DEFAULT 'A',
    CONSTRAINT usuario_codigo_no_vacio CHECK (
        length(btrim(codigo_usuario)) > 0
    ),
    CONSTRAINT usuario_nombre_valido CHECK (
        length(nombre_usuario) > 0 AND nombre_usuario = btrim(nombre_usuario)
    ),
    CONSTRAINT usuario_nombre_completo_no_vacio CHECK (
        length(btrim(nombre_completo)) > 0
    ),
    CONSTRAINT usuario_correo_valido CHECK (
        correo IS NULL OR (length(correo) > 0 AND correo = btrim(correo))
    ),
    CONSTRAINT usuario_hash_contrasena_no_vacio CHECK (
        length(btrim(hash_contrasena)) > 0
    ),
    CONSTRAINT usuario_rol_valido CHECK (
        rol_usuario IN ('ADM', 'USR')
    ),
    CONSTRAINT usuario_estado_valido CHECK (
        estado_registro IN ('A', 'I')
    )
);

CREATE UNIQUE INDEX usuario_nombre_unico
    ON fin_comun.usuario (lower(nombre_usuario));

CREATE UNIQUE INDEX usuario_correo_unico
    ON fin_comun.usuario (lower(correo)) WHERE correo IS NOT NULL;

CREATE TABLE fin_comun.usuario_empresa (
    codigo_usuario VARCHAR(64) NOT NULL,
    codigo_empresa VARCHAR(64) NOT NULL,
    estado_registro VARCHAR(1) NOT NULL DEFAULT 'A',
    CONSTRAINT usuario_empresa_pk PRIMARY KEY (codigo_usuario, codigo_empresa),
    CONSTRAINT usuario_empresa_usuario_fk FOREIGN KEY (codigo_usuario)
        REFERENCES fin_comun.usuario (codigo_usuario)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT usuario_empresa_empresa_fk FOREIGN KEY (codigo_empresa)
        REFERENCES fin_comun.empresa (codigo_empresa)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT usuario_empresa_estado_valido CHECK (
        estado_registro IN ('A', 'I')
    )
);

CREATE INDEX usuario_empresa_empresa_idx
    ON fin_comun.usuario_empresa (codigo_empresa);

COMMIT;
