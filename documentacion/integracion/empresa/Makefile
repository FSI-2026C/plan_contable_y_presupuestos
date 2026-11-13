SHELL := /bin/bash
.DEFAULT_GOAL := pdf

DOCUMENT := Acuerdo_modelo_comun_empresa
BUILD_DIR ?= /tmp/fsi-company-agreement-latex
LATEX := pdflatex
LATEX_FLAGS := -interaction=nonstopmode -halt-on-error -file-line-error

.PHONY: pdf
pdf:
	mkdir -p "$(BUILD_DIR)"
	$(LATEX) $(LATEX_FLAGS) -output-directory="$(BUILD_DIR)" $(DOCUMENT).tex
	$(LATEX) $(LATEX_FLAGS) -output-directory="$(BUILD_DIR)" $(DOCUMENT).tex
	cp "$(BUILD_DIR)/$(DOCUMENT).pdf" $(DOCUMENT).pdf
