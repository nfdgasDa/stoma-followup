package com.stoma.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** 单页应用路由回退：前端 history 路由直接访问时返回 index.html */
@Controller
public class SpaController {
    @GetMapping({"/", "/staff", "/staff/**", "/patient", "/patient/**"})
    public String index() {
        return "forward:/index.html";
    }
}
