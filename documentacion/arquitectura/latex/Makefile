DOCUMENTO = Arquitectura_grupo_01C
DIRECTORIO_SALIDA = build
COMPILADOR = pdflatex
OPCIONES = -interaction=nonstopmode -halt-on-error -file-line-error -output-directory=$(DIRECTORIO_SALIDA)

.PHONY: todo pdf limpiar
todo: pdf

pdf:
	mkdir -p $(DIRECTORIO_SALIDA)
	$(COMPILADOR) $(OPCIONES) $(DOCUMENTO).tex
	$(COMPILADOR) $(OPCIONES) $(DOCUMENTO).tex
	$(COMPILADOR) $(OPCIONES) $(DOCUMENTO).tex
	cp $(DIRECTORIO_SALIDA)/$(DOCUMENTO).pdf ../Arquitectura_grupo_01C.pdf

limpiar:
	rm -f $(DIRECTORIO_SALIDA)/$(DOCUMENTO).aux $(DIRECTORIO_SALIDA)/$(DOCUMENTO).log $(DIRECTORIO_SALIDA)/$(DOCUMENTO).out $(DIRECTORIO_SALIDA)/$(DOCUMENTO).toc $(DIRECTORIO_SALIDA)/$(DOCUMENTO).pdf
